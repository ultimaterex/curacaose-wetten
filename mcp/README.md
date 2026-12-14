# Curaçaose Wetten MCP

The stdio server runs locally on Node.js 20+ with Git installed. It reads the dataset bundled in the installed checkout. Use the AI / MCP button on the [reader](https://ultimaterex.github.io/curacaose-wetten/) to copy this configuration.

```json
{
  "mcpServers": {
    "curacaose-wetten": {
      "command": "npx",
      "args": ["-y", "github:ultimaterex/curacaose-wetten"]
    }
  }
}
```

For reproducibility, append a commit hash after a # in the GitHub argument. An existing installation may cache its snapshot. To use a checkout directly run `npm ci` at the repository root, then configure `node` with the absolute path to `mcp/index.js`. Run `npm test` to exercise a real stdio client.

| Tool | Example arguments |
| --- | --- |
| get_labor_coverage | `{}` |
| search_register | `{"query":"minimumloon"}` |
| list_all_laws | `{"category":"Arbeid","offset":0}` |
| search_legislation | `{"query":"minimumloon","archive":false,"limit":5}` |
| get_law_structure | `{"slug":"cvdr143989-1"}` |
| get_article | `{"law_slug":"cvdr143989-1","article_id_or_number":"1613a"}` |

Use the returned next_offset to continue a listing. Search and listings exclude the historical CVDR archive by default. Pass `"archive":true` to search_legislation or list_all_laws to include it. Direct lookups by slug still work. Browser preferences do not affect MCP. The legal_consultation prompt accepts a topic. The data includes historical versions from 2010 and publications that may have been amended or withdrawn. Check the source and applicability before relying on a result.


