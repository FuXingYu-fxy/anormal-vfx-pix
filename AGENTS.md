# Repository Guidelines

## 项目结构

应用代码集中在 `vfx-studio/`，以下路径均相对于该目录。

- `ui/src/` 存放 React 工作台，组件放在 `components/`，状态放在 `store/`，静态资源放在 `ui/public/`。修改界面时编辑源码，避免手改构建产物 `ui-dist/`。
- `sdk/core/` 负责特效编译与渲染，`sdk/assets/` 管理内置资产，`sdk/templates/` 存放模板，如 `projectile_fireball.vfx.json`。
- `server.mjs` 提供本地 API，`ai/` 负责生成流程，`electron/` 存放桌面端入口。

## 本地开发与构建

使用 Node.js 20 或更高版本，在仓库根目录运行 `npm install` 安装依赖。

| 命令 | 用途 |
| --- | --- |
| `npm run dev` | 同时启动后端和 Vite 热更新服务，无需另开 `npm start` |
| `npm run build` | 将 Web 界面构建到 `vfx-studio/ui-dist/` |
| `npm start` | 启动本地服务，预览已构建的界面 |
| `npm run electron:dev` | 启动 Electron 桌面开发环境 |
| `npm run typecheck` | 检查 TypeScript 类型，不生成文件 |

## 编码与命名

- 沿用相邻文件的两空格缩进、双引号和分号。当前没有独立的 lint 或格式化脚本，避免整文件重排。
- React 使用 TypeScript 具名函数组件，组件名用 PascalCase，属性类型命名为 `XxxProps`。函数显式声明参数和返回类型，类型与函数补充 JSDoc。
- 公共类型放在 `ui/src/types/`，纯工具函数放在 `ui/src/utils/`，自定义 Hook 放在 `ui/src/hooks/`。优先复用现有实现，保持 SDK 核心零运行时 npm 依赖。

### 组件化与复用

- 按职责拆分组件。页面负责布局与协调，将资源栏、预览区、时间轴等独立区域拆成子组件。禁止在单个组件中堆砌大段 HTML 或 JSX。
- 开发前先检查 `vfx-studio/ui/src/components/`。将常用 UI（如工具栏按钮、表单字段、弹窗操作区）抽成可复用组件，通过 Props 传入内容和行为。
- 禁止用多层无意义的容器包裹大块 HTML。仅为分组时使用 Fragment，保留语义、布局或交互所需的元素。
- 禁止复制粘贴相同或相似的实现。重复的同类 UI 用数据驱动渲染，共享交互逻辑提取为 Hook，重复的纯逻辑提取为工具函数。

### React Flow 事件处理

- 画布、节点和相关 Hook 中，能通过 React Flow 回调或组件事件直接完成的操作，优先在对应的事件处理函数中执行。避免用 `useEffect` 监听 Props 或 State 的变化，再间接触发该操作。只有事件无法覆盖所需行为时，才考虑用 `useEffect` 监听变化。
- 例如，用户完成节点拖拽后，在 `onNodeDragStop` 中提交位置，避免监听节点列表变化来推断拖拽是否结束。
- 事件监听的注册、订阅和清理不受上述限制，可正常使用 `useEffect`。

## 测试与验证

在仓库根目录的 `tests/` 下按功能命名 `*.test.mjs`，使用 `node:test` 和 `node:assert/strict`。修复缺陷时补充能复现问题的回归用例。当前未设置覆盖率门槛。

- 用 `node --test tests/card-preview.test.mjs` 单独运行预览测试，用 `npm test` 运行全套测试。
- 修改内置资产或模板后，运行 `npm run validate -- --all` 校验音画一致性。

## 提交与合并请求

沿用历史中的英文提交格式，如 `feat(mc3d): refine sculpted blade taper` 或 `docs: document SlashFX Studio V2.10`。范围可省略，每次提交聚焦一项改动。

建议在 PR 中说明改动目的、影响模块、验证命令及结果。有相关议题时附上链接。界面改动附前后截图，动态特效改动附相同参数下的预览录屏。
