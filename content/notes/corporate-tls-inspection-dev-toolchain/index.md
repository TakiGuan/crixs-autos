---
title: 换到 SASE 之后，企业 TLS 审查下的开发工具链排障记录
summary: 整理旧 Logseq 笔记时，发现几年前在传统代理下踩过的证书坑，换到 Cato 这类 SASE 后其实并没有消失。记录问题为什么变得更隐蔽，以及一套不关闭校验的统一配置方式。
date: 2026-12-29
category: Engineering
tags: [TLS, Networking, Tools]
lang: zh
draft: false
---

最近把以前记在 Logseq 里的旧笔记翻了一遍，看看哪些还值得迁到这里。2021 到 2024 年记下来的项目进度、会议纪要和零碎命令大多已经过时，唯独有一组跨了好几年的排障记录让我停了下来：Rust 引入依赖时报 `SSL Connect Error`、Python 和 Yarn 在内网撞证书错误、以及某个 MCP 工具在企业网络下 fetch 失败。

一开始我以为，公司网络从传统显式代理切到 Cato 这类 SASE 之后，这些老问题应该早就成了历史。但顺手在本机验证了一圈才发现，**问题不仅还在，而且变得比以前更隐蔽了**——所以决定把这组从 Logseq 迁移过程中挑出来的记录重新整理一遍，留在这里。

## 为什么换到 SASE 后，报错反而更像“玄学”

以前用传统显式代理时，体验虽然麻烦，但行为是一致的：不配 `HTTP_PROXY` / `HTTPS_PROXY` 基本全都连不上，配完之后所有流量走同一条路，出问题也集中爆发。

换成 Cato 这类带**选择性 TLS 审查**（Selective TLS Inspection）的 SASE 后，情况变了：

- 常见的公共开发源（比如 `github.com`、`registry.npmjs.org`、`pypi.org`）通常在旁路名单里，返回的是原始公共证书；
- 但稍微小众一点的源、新工具或第三方 API（比如 `crates.io`、`context7.com` 以及不少 SaaS / MCP 端点）会被拦截，并由企业 SASE 的根证书重新签发。

结果就是平时 90% 的命令都能正常跑，直到某天装一个新工具、连一个新 API，或者跑一段 Python 脚本，突然蹦出 `CERTIFICATE_VERIFY_FAILED`、`UNABLE_TO_VERIFY_LEAF_SIGNATURE` 或底层 socket 断开。因为刚才拉 GitHub 代码和装 npm 包明明都没事，很容易被带偏，以为是远端服务挂了。

## 真正的根因：各家运行时不共用同一套证书库

IT 部门把 SASE 根证书推到 Windows 系统根证书库之后，浏览器和原生客户端就自动信任了。但开发工具链各玩各的，信任库并不统一：

| 工具 / 运行时 | 默认证书来源 | 在 TLS 审查下的常见表现 |
| :--- | :--- | :--- |
| 浏览器、`curl.exe`、Python `urllib` | Windows 系统根证书库 | 正常通过 |
| Python `requests` / `httpx` / `pip` | 内置 `certifi`（Mozilla CA 束） | 忽略系统库，访问被审查域名时校验失败 |
| Node.js（旧版或工具自带运行时） | 内置 CA 束 | 容易报证书不可信；新版 Node 已逐步支持系统 CA |
| Deno | 内置 Mozilla CA 束 | 默认不读系统库 |
| Git for Windows | 默认 OpenSSL 证书束 | 访问被审查域名时校验失败 |
| Rust `cargo`（Windows） | `schannel`（系统库 + 吊销检查） | 证书虽被信任，但 CRL/OCSP 吊销检查常被防火墙拦下，报 `SSL Connect Error` |
| WSL2 | Linux 自身 `/etc/ssl/certs` | 与 Windows 根证书库隔离，需要单独导入 |

排查这类问题时，与其盲猜，不如先看目标域名到底是谁签的证书，再看报错的工具用的是系统库还是自带的 CA 束。

## 顺手清理掉 Logseq 里的“旧捷径”

翻回几年前记在 Logseq 里的解法，几乎清一色都是图省事的“直接关掉校验”：

- 给 MCP 启动脚本塞 `NODE_TLS_REJECT_UNAUTHORIZED=0`；
- 在全局 Git 配置里留着 `http.sslverify false`；
- 甚至改过第三方 Python 包源码，把 HTTPS 端点降级成 HTTP。

当时确实十秒就能跑通，但代价是把整个进程或全局命令的 TLS 校验一起关掉了，而且过一阵换台机器或重装环境，又得重新踩一遍。

## 一套不关校验的统一配法

更稳妥的做法是把 SASE 根证书整理成一份本地 PEM 文件（或者把公共 CA 束和 SASE 根证书拼成一个 `ca-bundle.pem`，例如放在 `~/.certs/ca-bundle-cato.pem`），再按运行时分别接上系统库或这份证书束：

**Python（`requests` / `pip` / `uv`）**

```powershell
# 指向包含公共 CA + SASE 根证书的合并 bundle
[Environment]::SetEnvironmentVariable("REQUESTS_CA_BUNDLE", "$HOME\.certs\ca-bundle-cato.pem", "User")
[Environment]::SetEnvironmentVariable("SSL_CERT_FILE", "$HOME\.certs\ca-bundle-cato.pem", "User")
```

如果使用 `uv`，也可以直接开启原生证书库支持（`--native-tls` 或设置 `UV_NATIVE_TLS=true`）；传统 `pip` 环境则可以装 `pip-system-certs` 让它直接读系统库。

**Node.js 与 MCP 工具**

优先使用新版 Node 的 `--use-system-ca`，或者通过 `NODE_EXTRA_CA_CERTS` 追加 SASE 根证书，不要再用 `NODE_TLS_REJECT_UNAUTHORIZED=0`：

```powershell
[Environment]::SetEnvironmentVariable("NODE_EXTRA_CA_CERTS", "$HOME\.certs\cato-root.pem", "User")
```

**Deno**

```powershell
[Environment]::SetEnvironmentVariable("DENO_TLS_CA_STORE", "mozilla,system", "User")
```

**Git for Windows**

删掉全局的 `http.sslverify false`，切到 Windows 原生 `schannel` 后端，直接复用系统根证书库：

```powershell
git config --global --unset http.sslverify
git config --global http.sslBackend schannel
```

**Rust / Cargo（Windows）**

保持证书校验开启，仅在企业防火墙拦截证书吊销列表（CRL）导致 `SSL Connect Error` 时，在 `~/.cargo/config.toml` 中关闭吊销检查：

```toml
[http]
check-revoke = false
```

**WSL2**

把导出的 `.crt` 根证书放进 Linux 信任目录并刷新：

```bash
sudo cp cato-root.crt /usr/local/share/ca-certificates/
sudo update-ca-certificates
```

## 小结

从显式代理换到 SASE，网络体验确实顺畅了不少，很多工具也在陆续向系统证书库靠拢。但只要企业 TLS 审查还在，而不同语言生态对信任库的实现依然各自为政，“GitHub 能连、某个新工具或 API 突然 TLS 报错”这类问题就还会反复冒出来。

趁着清理 Logseq 把这笔账一次理清，总比过两年再翻出一堆关校验的临时补丁强。
