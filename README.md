# BidCity MCP: Taiwan government tenders for AI assistants

[![BidCity MCP server](https://glama.ai/mcp/servers/hansai-art/bidcity-mcp/badges/score.svg)](https://glama.ai/mcp/servers/hansai-art/bidcity-mcp)

Search Taiwan's public procurement from Claude, Cursor or any MCP client: open tenders, award results, government agencies and winning vendors. The data comes from the public notices on Taiwan's Government e-Procurement System (政府電子採購網), organised daily by [BidCity 標案城](https://bid.aieo.tw/).

- 6 read-only tools, no API key, no sign-up
- Boolean search in Traditional Chinese (`影片 OR 動畫 -印刷`), 台 and 臺 treated the same
- Filters for city, category (工程 / 財物 / 勞務), budget, deadline and evaluation-type tenders (最有利標)
- Hosted server at `https://bid.aieo.tw/mcp`, plus this zero-dependency local bridge for clients that only speak stdio

BidCity also publishes bilingual feature stories on Taiwan's large public events, such as the Taiwan Lantern Festival and the Taiwan Design Expo, with the teams behind them: [bid.aieo.tw/features](https://bid.aieo.tw/features) (English: [bid.aieo.tw/en/features](https://bid.aieo.tw/en/features)).

## Tools

| Tool | What it does |
|---|---|
| `search_tenders` | Search tenders, awards, failed tenders, pre-announcements, RFIs and asset sales. Boolean keywords, city, category, budget range, date range, evaluation-type only, sort by newest, deadline or budget. |
| `radar` | New tenders first announced after a given date, as a short list (title, agency, budget, deadline, methods, link). Good for a daily scan. |
| `get_tender` | One tender in full: budget, deadline and opening time, tender and award method, place of performance, bidders and award amount, notice history and the official link. |
| `get_agency` | An agency's procurement profile: open tenders, recent awards, frequent winners and common categories. |
| `get_vendor` | A vendor's record: bids and wins, total awarded, frequent agencies and recent wins (by tax ID or BidCity vendor code). |
| `search_vendors` | Find winning vendors by name. |

## Use it

### Option 1: connect to the hosted server (recommended)

Any client that supports remote MCP over Streamable HTTP can use the URL directly:

```
https://bid.aieo.tw/mcp
```

- **Claude (web, desktop, mobile)**: Settings → Connectors → Add custom connector → paste the URL.
- **Claude Code**: `claude mcp add --transport http bidcity https://bid.aieo.tw/mcp`
- **Cursor** (`~/.cursor/mcp.json`):

```json
{
  "mcpServers": {
    "bidcity": { "url": "https://bid.aieo.tw/mcp" }
  }
}
```

### Option 2: run the local stdio bridge

For clients that only start local commands (for example Claude Desktop's `claude_desktop_config.json`). Needs Node.js 18 or later:

```json
{
  "mcpServers": {
    "bidcity": {
      "command": "npx",
      "args": ["-y", "github:hansai-art/bidcity-mcp"]
    }
  }
}
```

The bridge forwards every message to the hosted server and prints the replies. It has no dependencies and stores nothing. Set `BIDCITY_MCP_URL` to point it at another endpoint.

## Example prompts

- 「找出臺北市還沒截止，預算 100 萬以上的影片製作標案」
- 「這週新公告的最有利標活動案有哪些？」
- 「文化部最近一年常得標的廠商是誰？」
- "List open tenders in Taiwan for exhibition design with a budget over NT$1 million."

## Notes

- Tenders change: always confirm amounts, deadlines and eligibility against the official notice on the Government e-Procurement System before you bid. Each result links to it.
- Privacy: queries are answered without login and are not used to identify anyone. See [bid.aieo.tw/privacy](https://bid.aieo.tw/privacy).
- More about the MCP service: [bid.aieo.tw/guide/mcp](https://bid.aieo.tw/guide/mcp)

## 中文說明

標案城 MCP 讓 Claude，Cursor 等 AI 助手直接查台灣政府標案：招標中案件，決標結果，機關採購概況與得標廠商紀錄，資料來自政府電子採購網的公開公告，由[標案城](https://bid.aieo.tw/)每天整理。不用登入也不用金鑰，全部是唯讀查詢。

最簡單的用法是把 `https://bid.aieo.tw/mcp` 加進 AI 助手的自訂連接器。只能執行本機指令的工具，可以用上面 Option 2 的設定，透過 npx 啟動這個小程式。

標案城另外有中英雙語的[專題報導](https://bid.aieo.tw/features)，深度記錄台灣燈會，台灣設計展等大型公共活動的成果與幕後團隊。

## License

MIT
