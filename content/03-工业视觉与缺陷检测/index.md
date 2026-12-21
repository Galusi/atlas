---
title: 03 工业视觉与缺陷检测全景树
description: 传统 CV、有监督检测分割量化、无监督异常检测与产线边缘部署的结构化地图
tags:
  - 工业视觉
  - 缺陷检测
  - MOC
---

## 学科结构树

```mermaid
flowchart LR
    Root["03 工业视觉与缺陷检测"]
    Root --> Classic["1. 成像与传统 CV"]
    Root --> SupCV["2. 有监督检测与分割量化"]
    Root --> UnsupCV["3. 无监督/少样本异常检测"]
    Root --> Deploy["4. 产线评估与边缘部署"]

    Classic --> Opencv["OpenCV / Halcon: ROI / 滤波 / 形态学"]

    SupCV --> Det["目标检测: YOLOv8-11 / RT-DETR"]
    SupCV --> Seg["像素分割: U-Net / Mask2Former / SAM"]
    SupCV --> Tiny["微小目标: SAHI 切片 / Supervision"]

    UnsupCV --> AnomLib["框架: Anomalib (PatchCore / EfficientAd)"]
    UnsupCV --> ZeroShot["零/少样本: AdaptCLIP / WinCLIP"]

    Deploy --> Metric["产线指标: 漏检率 FN vs 过杀率 FP"]
    Deploy --> Engine["加速引擎: ONNX / TensorRT / OpenVINO"]
```

## 快速选型定位表

| 产线/实验场景 | 对应分支 | 首选方法 / 工具 | 一句话作用 |
|---|---|---|---|
| 缺陷类别明确、需要统计缺陷面积与严重度 | 有监督检测与分割 | [[YOLO与分割量化管线\|YOLO + 分割 + SAHI + Supervision]] | 精准定位微小缺陷并输出像素级掩码与面积指标 |
| 良品很多、缺陷极少或存在未知新缺陷 | 无监督异常检测 | [[Anomalib与无监督异常检测\|Anomalib (PatchCore / EfficientAd)]] | 仅靠正常样本训练，生成像素级异常热力图 |
| 模型漏检低但误报太高，需要上线提速 | 产线评估与部署 | [[产线过杀漏检与边缘部署\|数据清洗 + 阈值标定 + OpenVINO / TensorRT]] | 压低过杀率并满足产线毫秒级推理节拍 |

## 已沉淀核心卡片

- [[Anomalib与无监督异常检测]]
- [[YOLO与分割量化管线]]
- [[产线过杀漏检与边缘部署]]
