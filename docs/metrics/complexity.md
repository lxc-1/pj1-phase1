# 近似复杂度指标

由 `node scripts/generate-metrics.mjs` 生成。这里的“分支标记”统计 `if/for/while/case/catch/&&/||/??` 的词法出现次数；“近似圈复杂度”定义为分支标记数加文件数。该值用于比较模块分布，不等同于 AST 级静态分析结果。

| 分类 | 分支标记 | 近似圈复杂度 |
|---|---:|---:|
| core | 170 | 211 |
| composition / loader | 43 | 47 |
| plugins | 42 | 49 |
| tests | 4 | 8 |
| VSCode extension | 28 | 32 |
