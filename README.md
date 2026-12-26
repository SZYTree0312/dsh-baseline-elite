# 基线精修（dsh-baseline-elite）

一份纯配置 bundle：按 id 覆盖 dsh 内置的 `standard` / `ptc` / `cordis` 三个**声明行**，把我们此前在
[百炼成金模式](../bailian-gold-preset)与[鲸英模式](../dsh-whale-elite-preset)里验证过的取舍，反向落到基线三模式上。
不新增第四个预设，不含 Host / Client 代码；安装后选择器里仍是「标准模式 / PTC 模式 / 创造模式」。

## 为什么要做这件事

把 0.4.0-alpha.1 的三份内置 patch 与两份自研 preset 逐行摊开，差距不在工具数量，而在**行为约束**：

| 维度 | 0.4.0 内置 standard / ptc / cordis | 百炼成金 | 鲸英模式 | 本包改进后三模式 |
|---|---|---|---|---|
| 人设正文 | 一句 `You are a coding agent...` | 缓存稳定纪律 + 极简输出 | 三道检验闸门 + 事实纪律 | **模式定位 + 三道检验闸门 + 前缀与缓存纪律** |
| 压缩触发 | `compaction-basic` 无配置 → 默认 `0.8 / 0.16` | `0.92 / 0.3` + aliyun 路由摘要 | `0.9 / 0.4` | **`0.9 / 0.4`**（晚压、多留原文，不绑定厂商） |
| 工具结果裁剪 | 默认 `8192 / 4096 / 1024` | 同默认 | `32768 / 16384 / 8192` | **`32768 / 16384 / 8192`**（不截断构建/测试日志） |
| 精确编辑面 | 无 `str_replace_editor`，`apply_patch` 默认 | 关 `applyPatch` | `str_replace_editor` 常驻 + 关 `applyPatch` | **`str_replace_editor` 常驻 + 关 `applyPatch`** |
| 超限 glob 采样 | 默认开 | 默认开 | `sampleOverCapGlobResults: false` | **`false`**（避免「文件不存在」假象） |
| 计划闸门 | 基线 section，工具目录跨模式固定 | 微调措辞 | 追加「每步写明证明方式与反证输出」 | **追加证明闸门** |
| 委派复核 | spawn / fork / control 三行 | 分组 + claude-code/codex 禁用 | 分组 + `interrupt: false` | **分组 + spawn / fork / control（`interrupt: false`）** |
| 动态状态 | 0.4.0 新增 `progress-updates` | 不跟随 | 不跟随 | **不跟随**（见下节兼容性） |

内置三模式彼此差异只有几行：PTC 把 `tool-cordis` 换成 `tool-registry-ptc`；创造模式改了 persona 定位、
把技能行移到末尾并排除 `official-plugins` / `personalized-pages`、去掉 `tool-document`、
按 `profileContext` 启用插件管理/市场。这些定位差异本包全部原样保留，只在共同层加约束。

### 为什么两份 preset 的目标可以合并进同一套内核

百炼成金的一等指标是前缀缓存命中率，鲸英的是结论正确率。看似两路，落到配置上却同向：

- 压缩更晚、保留更多原文 → 缓存失效次数更少，也少一次「摘要把源码换掉」的错因；
- 工具目录固定、历史只追加、动态状态置尾部 → 既是缓存稳定的前提，也让每轮纪律文本逐字一致；
- 不裁剪工具结果、精确编辑、回读与可复现验证 → 直接压低返工轮数，返工本身就是最贵的未命中输入。

**没有**灌进基线的两项，都是有边界的：百炼的 `summarizationProvider: aliyun` / `summarizationModel: qwen3.8-flash`
绑定了阿里云百炼端点，基线应厂商中立；`includeRuntimeContext: false` 牺牲沙箱/审批策略进 prompt 来换前缀稳定，
只适合百炼这条端点，通用模式不该关。

### 兼容性裁决（0.3.0 ∩ 0.4.0）

行集取 0.3.0-rc.5 与 0.4.0-alpha.1 的共同部分：

- 0.4.0 新增的 `dsh-progress-updates` 在 0.3.0 不存在，覆盖三模式时若带上它，本机 0.3.0 会挂载失败；
  本包与百炼/鲸英一致，不跟随这一行，保住一份补丁跨两段通用。
- 0.4.0 移除的 `dsh-workflow-ptc` / `dsh-tool-workflow` / `dsh-tool-ralph` 已从委派分组删掉，
  与 0.3.0 共存无冲突；`delegation` 分组形态沿用 0.3.0（与 0.4.0 顶面 `tool-subagent*` 三行等价）。
- `engines.dsh` 为 `>=0.3.0-rc.5 <0.5.0`。0.2.2 没有 `dsh-tool-document` / `dsh-tool-cordis`，
  因此不宣称兼容 0.2.2 线；旧版本用百炼或鲸英 preset 本身。

## 安装

```bash
dsh plugin --profile desktop add github:SZYTree0312/dsh-baseline-elite
```

Windows 桌面端走本地 link：

```bash
dsh plugin --profile desktop add link:<绝对路径>\dsh-baseline-elite
```

装完重启桌面端（不是刷新页面）。卸载：

```bash
dsh plugin --profile desktop remove dsh-baseline-elite
```

## 已验证

在 0.3.0-rc.5 桌面版本体（Electron-as-Node）实跑：

```bash
ELECTRON_RUN_AS_NODE=1 "./DeepSeek Harness.exe" \
  "resources/app.asar/dsh/node_modules/@deepseek-ai/dsh/lib/bin.js" \
  --profile web --patch cordis.patch.yml --dump-config > dump.yml
ELECTRON_RUN_AS_NODE=1 "./DeepSeek Harness.exe" \
  scripts/verify.cjs "resources/app.asar/dsh/node_modules" dump.yml
```

- `--dump-config` `exit=0`；三条覆盖行各仅一条，无重复行、无新增警告。
- `scripts/verify.cjs`：`checked=242 failures=0`（三条声明的 id/order/无 `config.name`、关键行、
  persona 模板变量白名单、压缩与裁剪参数、计划证明闸门、模式专属契约、全部包名存在性）。
- 0.4.0-alpha.1 源码侧：`evaluatePluginCompatibility` 对 `0.3.0-rc.5` 与 `0.4.0-alpha.1` 均为 OK；
  30 个 `@deepseek-ai/*` 包引用全部命中，39 个配置键全部存在。

## 许可

MIT
