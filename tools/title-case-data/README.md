# 林致远职称申报材料 · 生成源数据

本目录保存「职称评聘综合申报」实训案例的源数据（9 份 JSON），由原始培训文档解析得到。
案例人物、单位、证件号、论文与项目等均为虚构，仅用于培训填报演练。

`案例数据生成脚本.py` 会读取本目录，生成：

- `林致远_职称申报材料/`：按材料类别分目录的 docx / xlsx / pdf / txt / csv 样例
- `public/downloads/linzhiyuan-title-evaluation-materials.zip`：系统内「下载练习材料」按钮使用的压缩包

## 运行

依赖 Python 3、officecli 和 LibreOffice（`soffice`）：

```bash
python3 案例数据生成脚本.py
```

常用参数：

```bash
python3 案例数据生成脚本.py --out /tmp/材料样例 --no-zip   # 只生成到临时目录
python3 案例数据生成脚本.py --data ./tools/title-case-data  # 显式指定源数据
```

脚本会先清空输出目录再生成；默认同时重建下载 zip。
