# 组员本地启动说明（Windows）

**推荐：双击仓库根目录的 `start-preview.bat`**，脚本自动完成依赖安装、构建与启动，并打开新版界面。未安装 Node.js 24 时会给出明确提示。

**手动启动（等价步骤）**：

```powershell
npm ci                                    # 首次或依赖变更后运行
node build.mjs dist\offline.html          # 必须构建：dist/ 不入库，未构建则服务无法启动
node scripts\preview-career-profile.mjs   # 启动本地预览服务（默认 127.0.0.1:18777）
```

然后浏览器打开：

- 新版界面（经历库 / AI 简历 / 岗位探索等）：<http://127.0.0.1:18777/app/>
- 旧版工作台：<http://127.0.0.1:18777/>

**常见问题**：

| 现象 | 原因与处理 |
| --- | --- |
| `Cannot find module ... dist\server\index.js` | 没有执行构建，先运行 `node build.mjs dist\offline.html` |
| 页面按钮"无反应" | 请通过本服务的 http 地址访问；**不要**双击 `dist\offline.html`（离线页只支持岗位浏览与收藏，后端功能已改为给出明确提示），**不要**用静态托管/文件方式直接打开页面 |
| 无法登录旧账号 | 预览服务默认内存存储，重启后账号数据清空；需要持久化可在启动命令后加存储目录参数，如 `node scripts\preview-career-profile.mjs 18777 .local-data` |
| 想用真实 DeepSeek | 复制 `.env.example` 为 `.env` 并填入 `DEEPSEEK_API_KEY`；未配置时自动使用演示模式 |
| 免配 Key 直接体验 | 访问在线托管版 <https://moowork-career-radar-workbench.netlify.app/app/>（向维护者获取访问密码即可） |
| 停服务 | 关闭最小化的"Career Radar 本地预览服务"窗口 |
