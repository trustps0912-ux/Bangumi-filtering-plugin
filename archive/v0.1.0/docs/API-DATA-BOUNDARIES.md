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
