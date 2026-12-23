---
title: Why You Should Not Run OPC UA Full Browse Against PLCs
summary: Tracing a misleading device health-check error back to a full async OPC UA browse feature, and seeing how one unchallenged assumption snowballed into a chain of patches.
lang: en
draft: false
---

I investigated a plant incident today and ended up uncovering a textbook counterexample of building a feature without checking the real requirement. It is worth writing down as a reminder.

## Starting from a Misleading Health-Check Error

The symptom in the ticket looked straightforward. When a user clicked "Device health check" in the portal, a dialog reported that accessing the OPC UA endpoint with the configured security settings had failed, and prompted them to open an IT support ticket.

When I tested the same device directly, nothing on the machine side was broken. The edge gateway was online, the OPC UA connection worked, time sync passed, and signals were still being collected normally.

The failure came from a `/browse` endpoint that the health check called along the way. The backend had recently added a browse lock to that endpoint: whenever a background Full Browse was running on the same OPC UA server, synchronous browse requests immediately returned `400`. The frontend did not distinguish between status codes. Whether the caller lacked permission or hit an active browse lock, the UI turned every failure into an endpoint security error.

Even more surprising was a side remark from the user in the ticket: a single refresh had recently been running for over an hour.

## Moving the Whole PLC Tree to the Cloud Just to "Stay in Sync"

Digging through the code and work items, the original intent behind Full Browse was modest enough:

- Make signal configuration faster by reading node lists from a cloud database instead of waiting on live requests every time.
- Validate node addresses during bulk signal imports against a complete node table.
- Support discrepancy detection by finding nodes that were deleted on the PLC but still configured on the platform.

From there, the team jumped straight to an assumption: the cloud database needed to keep a full, synchronized copy of every OPC UA server's node tree.

Keeping that copy "in sync" kept piling on more machinery. Because a single full scan was too slow and timed out, it was rewritten as an asynchronous background job that walked the entire address space level by level from the root, sending batches through the edge gateway to the PLC and writing every node back to the database. To keep users from forgetting to trigger it, the checkbox was removed so creating a server forced a full scan automatically. To keep the cache from going stale, a weekly scheduled job was added to sweep every OPC UA server across plants in the early morning.

Yet nobody stopped to ask a basic question: a single PLC or industrial gateway can easily expose hundreds of thousands of nodes, while a plant may only collect a few hundred signals from it. Why sync hundreds of thousands of unused nodes to the cloud in the first place?

## How One Bad Premise Snowballed into Patches

What followed over the next two months reads like a textbook case of accidental complexity:

1. Writing hundreds of thousands of nodes into the database caused table locks and deadlocks.
2. To stop concurrent writes from colliding, a server-wide browse lock was added, which immediately blocked normal interactive node expansion and device health checks with `400` errors.
3. Large servers could not finish a scan in time and kept getting rescheduled, so the message queue lock timeout was stretched to two hours.
4. Over a hundred full-browse jobs started piling up in the queue, prompting discussions about scaling out the background workers and building a new "cancel full browse" feature.

Every change looked like a reasonable bug fix in isolation. Viewed together, all of them were just cleaning up after the original premise that full-tree sync was required.

## Why This Breaks Down on the Factory Floor

Measured against the OPC UA specification and standard industrial practice, unbounded recursive full browse is a well-known anti-pattern.

First, `Browse` in OPC UA is one-hop by design. An address space is a graph, not a flat export, and there is no protocol primitive for pulling the whole tree at once. Mature industrial clients, such as SCADA configuration tools and OPC UA debuggers, rely on lazy loading: expand one level when the user clicks, and cache the branches they actually visit. Ironically, this platform's own node tree already supported on-demand expansion, only to get blocked by the lock introduced for background full scans.

Second, on embedded PLCs such as the SIMATIC S7-1500 commonly found on production lines, the OPC UA server runs directly in controller firmware and shares CPU and communication memory with real-time control tasks. Pointing unbounded, cloud-driven recursive scans at a resource-constrained PLC can easily run for one to two hours, drive up communication load, and risk dropping connections.

Most importantly, paying the cost of scanning hundreds of thousands of nodes to serve a few hundred configured signals never adds up. Bulk import validation only needs a targeted batch read against the `NodeId` list in the imported file. Missing-node detection only needs to check the configured signal list, or rely on the unknown-node errors already returned by edge subscriptions. Both approaches are orders of magnitude lighter, and more accurate than trusting a week-old full cache.

## Deleting Beats Patching

In the work item for the weekly schedule, one acceptance criterion specifically noted running the job overnight "to avoid disrupting plant work." The team knew full scans put real strain on the shop floor, yet all the effort went into scheduling off-hours, adding locks, extending timeouts, and scaling workers instead of questioning whether full-tree sync was needed at all.

If the design had started from actual usage — on-demand expansion for picking tags, and targeted `NodeId` checks for imports and missing signals — asynchronous full browse would never have been built.

At this point, rather than adding a cancel button or throwing more workers at the queue, the simplest and cleanest architectural fix is to turn it off and delete it.
