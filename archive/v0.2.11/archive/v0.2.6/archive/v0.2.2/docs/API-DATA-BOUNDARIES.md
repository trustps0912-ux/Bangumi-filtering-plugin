# API 与数据边界

## 已核实可用的公开字段

根据 Bangumi API 仓库当前的 OpenAPI v0 定义：

- `Subject.rating.score`：条目评分。
- `Subject.rating.total`：评分总人数。
- `Subject.rating.count`：各星级评分数量分布。
- `POST /v0/search/subjects` 的 `filter.rating` 与 `filter.rating_count` 支持评分及评分人数条件。
- Subject 详情接口：`GET /v0/subjects/{subject_id}`。

## 当前没有的字段

目前的 Subject schema 没有公开条目讨论主题数或条目吐槽数。因此不把 `stat.comments` 等其他模型上的字段错误套用到 Subject，也不把“收藏数”当作讨论数或评论数。

## 请求约束

- 扩展仅在页面已有 subject ID 时请求 subject 详情，不对站点进行批量爬取。
- Service Worker 按 ID 去重请求；同一页面本次扫描最多处理 40 个条目 ID，并限制为最多 3 个并发 API 请求。
- 缓存 4 小时，仅保存 subject ID、score、rating total 和写入时间。
- 不传用户令牌，不读取用户评论正文。
- 请求异常、429、超时或字段不合法时 fail-open。

如需增加评论/讨论数量阈值，先确认权威 API 端点、字段语义、请求额度和用户协议，再实现数据适配器与测试。


## 用户个人收藏状态过滤

使用官方端点 `GET /v0/users/{username}/collections`，通过 `subject_type`、`type`、`limit` 和 `offset` 分页读取可公开访问的收藏记录。响应是分页对象，记录数组位于 `data` 字段（不是顶层数组）。

媒体类型编码：书籍 `1`、动画 `2`、音乐 `3`、游戏 `4`、三次元 `6`。收藏状态编码：想看/想读/想听/想玩 `1`、看过/读过/听过/玩过 `2`、在看/在读/在听/在玩 `3`、搁置 `4`、抛弃 `5`。

私有收藏需要访问令牌。本项目不提取、不读取、不保存 Bangumi 登录令牌；如果接口无法返回用户所选状态，必须 fail-open，不得尝试绕过权限。成功读取的条目 ID 仅保存在 `chrome.storage.local`，缓存 30 分钟，不写入 Chrome Sync。分页解析必须有自动化测试覆盖 `{ total, limit, offset, data }` 响应形状。
