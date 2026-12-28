---
title: When Proxy Failover Stalls IoT Edge Telemetry
summary: Planned power maintenance failed a regional proxy over to another continent, pushing RTT to 315 ms and backing up nearly a million messages on two IoT Edge nodes. Notes on diagnosing the bottleneck, draining the backlog with MaxUpstreamBatchSize, and two surprises during cleanup.
lang: en
draft: false
---

I recently handled a factory telemetry delay triggered by a cross-continent proxy failover. What started as an empty production dashboard turned into an online backlog drain of nearly a million messages before maintenance even ended, followed by two hidden traps during post-maintenance cleanup.

## Starting from an Empty Production Board

The ticket was simple. On the shopfloor hourly count dashboard at a plant in India, the current morning shift showed no data at all.

Tracing the pipeline backward from the cloud, the web app, SQL database, stream processing (ASA), time-series store (ADX), and IoT Hub were all healthy, with zero IoT Hub throttling. The machine itself was still producing parts and emitting signals. The latest records landing in the database were simply stamped more than four hours earlier, before the morning shift had even started.

The bottleneck sat at the edge. On two high-volume Classic IoT Edge nodes in the same region, the local `edgeHub` upstream queues had grown to over **800k** and **370k** messages. End-to-end latency had passed **4.5 hours** and was widening linearly by roughly 20 minutes every hour.

## Cross-Continent Proxy Detour, and Why Restarting Would Not Help

Lining up the timestamps showed that every edge node in the region had experienced a simultaneous 2-minute disconnect and reconnect the previous evening.

Checking `edgeHub` logs and DNS directly on the host exposed the root cause. The corporate outbound proxy hostname sits behind GeoDNS with `TTL=0`. A regional hub site was undergoing 26 hours of planned power maintenance, taking the local proxy nodes offline. GeoDNS automatically failed India traffic over to a proxy in Germany.

As a result, telemetry was taking a long detour: **India plant -> proxy in Germany (~150 ms pure TCP RTT) -> IoT Hub in Singapore (~315 ms end-to-end round-trip)**.

Someone asked whether restarting `edgeHub` would reconnect it to a healthy local node. Repeated `dig` checks showed GeoDNS returning only the Germany proxy IP. Restarting before maintenance ended would have disrupted local modules and forced `edgeHub` to reload over 2 GB of persisted queue state only to reconnect to the exact same remote proxy.

It was also worth checking why a newer OpenShift-based edge deployment in the same region stayed healthy. It hit the same 2-minute disconnect, but it batches messages far more tightly. Even though it carried more signal rows than one of the affected nodes, its upstream rate was only around **9 msgs/s**, so it caught up within two minutes. The two Classic IoT Edge nodes were emitting **27–30+ small messages per second**, which slammed straight into the high-RTT throughput ceiling.

## Checking the Safety Net, Then Breaking the Bottleneck

At first glance, there seemed to be little the platform side could do except post a user banner and wait for maintenance to end at 21:00 IST. I checked the safety margins first:

- **Disk headroom**: The root partitions backing the `edgeHub` RocksDB stores still had 10 GB and 12 GB free. At 0.15–0.20 GB/h growth, both hosts could easily survive until maintenance ended.
- **Message TTL**: The primary production telemetry route had a 48-hour TTL configured, so no production counts were being dropped.

With almost ten hours left in the maintenance window, I looked closer at how `edgeHub` flushes upstream. `MaxUpstreamBatchSize` was not configured anywhere in the deployment templates, leaving `edgeHub` on its default of **`10`**.

With a 315 ms cross-continent RTT, each `SendMessageBatchAsync` round-trip took roughly **430–550 ms**. Sending 10 messages per round-trip over a single `AmqpWs` tunnel caps throughput at **`18–23 msgs/s`**, matching the stalled send rates on both nodes almost to the decimal.

Comparing the options made the choice clear:

- **Enable GZip compression**: Bandwidth was nowhere near saturated. The limit was round-trips per second, not payload size, so compression alone would not fix the backlog.
- **Turn on upstream OPC Publisher batching**: Helpful for reducing new message rates, but powerless against the 900k+ messages already sitting inside `edgeHub`.
- **Increase `edgeHub` `MaxUpstreamBatchSize`**: A single environment variable change that leaves message formats untouched and immediately multiplies how many queued messages drain per round-trip.

The hard constraint was the **256 KB** IoT Hub AMQP batch limit. After pulling per-message payload percentiles from host Prometheus metrics (P50 `1.8 KB`, P90 `2.6 KB`, P99 `7.6 KB` on the main route), I rolled out a targeted high-priority layered deployment in two steps:

| `MaxUpstreamBatchSize` | Estimated P90 Batch Size | Measured Upstream Rate | Net Queue Change | Upstream Errors |
| :--- | :--- | :--- | :--- | :--- |
| Default `10` | ~26 KB | `19.0 msgs/s` | `+27.6 msgs/s` (growing) | 0 |
| Canary `40` | ~104 KB | `62.5 msgs/s` (3.3x) | `-17.3 msgs/s` (draining) | 0 |
| Tuned `60` | ~156 KB | `85–90 msgs/s` (4.2x) | `-38 to -62 msgs/s` (fast drain) | 0 |

We also weighed pushing the batch size to `80` or `100`. At P90, `100` already crosses 260 KB and risks `MessageTooLarge` retries. At `60`, we kept roughly 100 KB of safety margin while still clearing both backlogs well ahead of maintenance completion.

## Watching the Bottleneck Shift to Stream Processing

Once both nodes switched to `60`, they pushed data into the cloud at **2.5–2.8x** normal throughput. Adding ADX ingestion and ASA lag into our periodic checks quickly revealed a classic secondary effect: the shared cloud stream processing job (ASA) could not keep pace with both edges draining at full tilt, and ASA lag climbed from **19 minutes** to **35 minutes**.

That confirmed our decision not to push the batch size to `80` or `100`. Pushing harder at the edge would only have moved more pressure onto ASA. As soon as the smaller node finished draining and total ingress dropped by half, ASA lag turned around and fell straight back to zero.

More than five hours before the power maintenance ended, both plants were back to **12–15 seconds** end-to-end latency. Dashboards returned to real time, monitoring alerts cleared, and hourly ADX checks confirmed zero data loss.

## Two Surprises During Post-Maintenance Cleanup

The most useful lessons came after maintenance finished. Once GeoDNS failed back to the local regional proxy and RTT dropped from 315 ms down to **~59 ms**, I deleted the temporary `MaxUpstreamBatchSize=60` layered deployment to restore the baseline. Two surprises surfaced back to back:

1. **Deleting a layered deployment does not recreate `edgeHub`**
   The desired twin no longer contained `MaxUpstreamBatchSize`, and `edgeAgent` reported `200`, yet the container never restarted. Inspecting the host sockets showed `edgeHub` still running with `batch=60` and still holding its long-lived TCP connection open to the Germany proxy. To force a clean baseline revert and drop the remote socket, I had to apply a short-lived deployment explicitly setting `MaxUpstreamBatchSize=10`, verify the container recreated against the local proxy, and then delete that temporary deployment.

2. **Container recreation stalled because Docker lacked `NO_PROXY`**
   When `edgeAgent` tried to recreate `edgeHub`, its default `on-create` image pull policy attempted to reach our private container registry (Private Endpoint ACR) and timed out after 6 seconds through the local proxy. The registry resolved to a private IP that the host could reach directly without a proxy. Recreating `edgeHub` had worked earlier through Germany only because that proxy happened to route to the private endpoint. Back on the local proxy, a missing `NO_PROXY` entry in Docker's `https-proxy.conf` was forcing private registry traffic into a proxy that dropped it.

To get through cleanup immediately, I paired `MaxUpstreamBatchSize=10` with `imagePullPolicy="never"` so `edgeAgent` reused the locally cached image. Right after both nodes returned to baseline, I added the private ACR domains to Docker's `NO_PROXY` configuration on both hosts (matching healthy sibling nodes) and verified direct image pulls worked cleanly.

## Takeaways

- **Do not over-engineer legacy components**: Afterward, we discussed building an adaptive controller to tune `MaxUpstreamBatchSize` dynamically based on queue depth and payload size. Classic IoT Edge is already being phased out in favor of newer edge infrastructure, and changing an environment variable restarts `edgeHub` anyway. Documenting the diagnosis and the temporary layered deployment runbook is far more practical than writing fragile automation.
- **Connectivity checks miss detours**: Existing DNS and proxy health checks verified only whether the proxy resolved and accepted connections, not whether it resolved to a local node or another continent. Network monitoring stayed green while telemetry lagged by over four hours.
- **Close the notification gap**: Neither platform operations nor the plants received advance notice of the 26-hour regional proxy maintenance. Fast mitigation helps, but getting on the infrastructure maintenance notice list prevents the surprise in the first place.
