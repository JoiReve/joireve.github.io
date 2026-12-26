---
title: "Passerby 的第一次重构"
date: "2026-12-27T01:30:48+08:00"
draft: false
description: "记录 Passerby v0.2.4 的代码结构问题与第一次重构方向：解耦 OpenCV 类型、拆分引擎与后处理。"
tags:
  - 项目
math: false
---

## 项目

项目链接：<https://github.com/JoiReve/Passerby>，当前版本 v0.2.4。

## 迭代方向

- **v0.3.x**：读下一帧、推理这一帧、显示上一帧同时进行的推理流水线
- **v0.4.x**：OpenCV DNN、ONNX Runtime 与 CUDA 的快速切换

## 代码结构：问题与重构方向

- **公共类型是 `OpenCV` 的**：`Detection` 里是 `cv::Rect`，`FrameReader::read` 和 `detect()` 的参数是 `cv::Mat`；想复用的解码 `/NMS` 只要一提 `cv::Rect` 就必须依赖 `OpenCV`。
  - 重构：定义自己的 `Frame`、`Detection`。
- **引擎和模型混在一个类里**：`OpenCvDnnDetector` 同时装着 `cv::dnn::Net` 和解码 `/NMS`，而且 `NMS` 直接调了 `cv::dnn::NMSBoxes`。
  - 重构：引擎部分留在 `src/backends/opencv_dnn/`，解码 `/NMS` 放到 `src/core/`，`NMS` 自己写；后续新增 `ORT` 时只写“加载 `onnx` + `forward`”，其余可以完全复用。
- **目录没有边界**：现在任何文件都能 `#include <opencv2>`。
  - 重构：按职责划分为 `src/io/`（读帧、显示、写文件）、`src/backends/opencv_dnn/`（引擎）、`src/core/`（类型、后处理、后面的队列/流水线）。
