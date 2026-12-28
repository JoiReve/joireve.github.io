---
title: "从一帧的角度出发复习 Passerby 检测原理"
date: 2026-12-29T01:09:47+08:00
draft: false
description: "以 VideoSample 第 0 帧为例，按读帧、LetterBox、Blob、YOLOv8n 推理、候选筛选、坐标还原、NMS 去重到结果交付的顺序，复习 Passerby 的检测原理与每一步的数值结果"
tags:
  - 项目
math: false
---

> 以项目中 `assets/VideoSample.mp4` 的第 0 帧为例（`id = 0`，1280×720，3 通道 BGR）；
> 模型是 YOLOv8n (ONNX)，输入 `1×3×640×640`，输出 `1×84×8400`；
> 默认参数如下：`target_class_id = 0`（person）、`conf_threshold = 0.5`、`iou_threshold = 0.45`。
>
> 这一帧最后留在 `tests/golden/VideoSample_auto.csv` 里的结果就是这 5 行：
>
> ```text
> 0,487,0,612,705,0.855
> 0,334,0,243,707,0.845
> 0,0,1,212,718,0.842
> 0,1013,93,196,618,0.704
> 0,1192,141,87,414,0.664
> ```
> 
> 接下来就是看怎么拿到这个大结果的。
---

## 一、读帧（Read）

- `main.cpp` 循环里调用 `fr->read(frame)`，实际是 `VideoFrameReader::read` 里的 `cap_.read(frame)`；
- 得到这一帧的 `cv::Mat`：**1280×720×3，BGR**；
- 这是循环第一次，`id = 0`；之后这一帧在 CSV 里的 `id` 列就是 0；

---

## 二、LetterBox（`Preprocess` 阶段前半）

`detect()` 进入 `STAGE_TIME_TRACKER_SCOPE("Preprocess")`，先调用 `preprocess(image, lb_info)`：

> 为什么要 LetterBox：直接拉伸成 640×640 会把行人变形；等比缩放保证不变形，短边不足的地方用 114 灰色补齐。

1. 检查：图非空、通道数 == 3；
2. 这是**第一帧**（`lb_cached_ == false`），所以计算 LetterBox 参数：

```cpp
scale_w = 640 / 1280 = 0.5
scale_h = 640 / 720  ≈ 0.8889
scale   = min(scale_w, scale_h) = 0.5          // 等比缩放，整张图放得进 640×640

new_w = round(1280 × 0.5) = 640
new_h = round(720  × 0.5) = 360

pad_w = (640 - 640) / 2 = 0                    // 左右灰边
pad_h = (640 - 360) / 2 = 140                  // 上下灰边
```

3. 创建一张 **640×640、CV_8UC3、填充 114 灰色** 的画布；
4. 把 1280×720 的原帧 `cv::resize` 成 640×360；
5. 把缩放后的图拷贝到画布 `(0, 140)` 的位置。
   → 从此这一帧的内容在 640 坐标系里：**x 不变，y 整体 +140**。

把 `lb_info = { scale=0.5, pad_w=0, pad_h=140 }` 按值传出，留给后面还原坐标用。

---

## 三、Blob（`Preprocess` 阶段后半）

```cpp
cv::dnn::blobFromImage(input_blob, blob_, 1.0 / 255, cv::Size(), cv::Scalar(0, 0, 0), true, false);
```

| 参数 | 值 | 对这一帧做了什么 |
|---|---|---|
| scale | `1.0 / 255` | 像素 0~255 → 0~1（灰边 114 → 0.447） |
| size | `cv::Size()` 空 | 不再缩放（已经 LetterBox 过） |
| mean | `(0,0,0)` | 不减均值 |
| swapRB | `true` | BGR → RGB（模型训练用 RGB） |
| crop | `false` | 不裁剪 |

得到 `blob_`：**1×3×640×640 的 float32，NCHW，RGB，0~1**。

---

## 四、过模型（`Reason` 阶段）

```cpp
net_.setInput(blob_);
net_.forward(outs_, outNames_);
```

这一帧的 `outs_[0]` 是 `[1, 84, 8400]` 的 float 张量，也就是模型给这一帧的 **8400 个候选框**：

- **84 = 4 + 80**：每个候选框有 4 个坐标 + 80 个 COCO 类别分数（YOLOv8 没有单独的 objectness，类别分数就是置信度）；
- 行 0~3：`cx, cy, w, h`，中心点 + 宽高，单位是 **640 输入画布的像素**；
- 行 4~83：80 个类别分数；person 是第 0 类 → **行号 4**；
- **8400 = 80×80 + 40×40 + 20×20**：三个下采样尺度（stride 8 / 16 / 32）上的预测点数。

内存按行连续存放（84 行 × 8400 列）：

```text
          第 0 列    第 1 列    ...   第 8399 列
第 0 行     cx          cx                cx
第 1 行     cy          cy                cy
第 2 行     w           w                 w
第 3 行     h           h                 h
第 4 行   class0      class0            class0    ← person 分数
...
第 83 行  class79     class79           class79
```

取第 `row` 行第 `i` 列：`data[row * 8400 + i]`。

---

## 五、筛候选（`Postprocess` 阶段，`decodeYoloV8` 前半）

进入 `Postprocess` 后先检查输出张量本身：

- `outs_[0]` 非空；`dims == 3` 且 `size[0] == 1`；类型 `CV_32FC1`；内存连续；
- `decodeYoloV8` 再检查参数：`data != nullptr`、`out_dim >= 5`、`num_anchors > 0`、`target_class_id ∈ [0, out_dim - 4)`（这里是 `[0, 80)`）；
- 任何一项不过 → `throw InferenceError`，`main` 打印“第 N 帧推理失败”并返回退出码 4。

然后对这一帧的 8400 个候选框逐个看：

1. 如果 `data[4 * 8400 + i] < 0.5` 则舍去；
2. 如果存在其他类别分数比 person 更高（或分数相等且 class_id 更小），说明 person 不是最高分 → 舍去；

通过这两个条件的候选框，读出它的 `cx, cy, w, h`，准备还原坐标。

通过筛选的通常是几十到上百个 **互相重叠** 的候选框——因为同一个行人附近的不同预测点都会给出高分。

---

## 六、坐标还原（`decodeYoloV8` 后半）

模型给的是“640 画布里的中心点 + 宽高”，必须做 LetterBox 的逆运算：

```cpp
orig_cx = (cx - pad_w) / scale = (396.5 - 0)   / 0.5 = 793
orig_cy = (cy - pad_h) / scale = (316.25 - 140) / 0.5 = 352.5
orig_w  = w / scale = 306   / 0.5 = 612
orig_h  = h / scale = 352.5 / 0.5 = 705
```

再从“中心 + 宽高”换成“左上角 + 宽高”，并裁剪到 1280×720 内：

```cpp
left   = max(0,        int(793 - 612 / 2)) = 487
top    = max(0,        int(352.5 - 705 / 2)) = 0
right  = min(1280,     int(793 + 612 / 2)) = 1099
bottom = min(720,      int(352.5 + 705 / 2)) = 705
→ Detection{ x=487, y=0, w=612, h=705, confidence≈0.855, class_id=0 }
```

也就是 CSV 里的 `0,487,0,612,705,0.855`。

注意：代码里用的是 `static_cast<int>` 截断取整（不是四舍五入）；一定**先减 `pad` 再除 `scale`**；裁剪到原图范围是为了处理框略微越界；`right <= left || bottom <= top` 的退化框直接丢弃。

---

## 七、去重（`NMSDetections`）

解码后这一帧有**很多**候选框，同一个行人会被很多个框框住。NMS（非极大值抑制）把它们去重：

1. 所有候选框按 `confidence` 从高到低排序；
2. 取当前最高分的框，保留；
3. 和它 **IoU > 0.45** 的框全部标为抑制（删掉）；
4. 继续取下一个没被抑制的框，重复 2~3；
5. 输出保留的框（顺序就是置信度降序）。

**IoU** = 交集面积 ÷ 并集面积（并集 = A 面积 + B 面积 − 交集）。代码里 `boxIoU` 用两个框的 `x, y, w, h` 算：

```cpp
ax2 = a.x + a.w, ay2 = a.y + a.h      // 右下边界
交集宽 = max(0, min(ax2, bx2) - max(a.x, b.x))
交集高 = max(0, min(ay2, by2) - max(a.y, b.y))
IoU   = 交集 / (a.w*a.h + b.w*b.h - 交集)
```

输出顺序是置信度降序，所以 CSV 里同一帧的多行也按这个顺序写。

这一帧经过 NMS 后剩 **5 个框**，按置信度降序：

| 顺序 | x | y | w | h | score |
|---|---:|---:|---:|---:|---:|
| 1 | 487 | 0 | 612 | 705 | 0.855 |
| 2 | 334 | 0 | 243 | 707 | 0.845 |
| 3 | 0 | 1 | 212 | 718 | 0.842 |
| 4 | 1013 | 93 | 196 | 618 | 0.704 |
| 5 | 1192 | 141 | 87 | 414 | 0.664 |

---

## 八、交付（CSV / 画框 / 计时）

`detect()` 把 5 个 `Detection` 返回给 `main`：

**写 CSV**（`--dump`）：`CSVSnapshot::writeCSV(d, 0)` 逐框写一行，坐标整数、score 保留 3 位小数，就是开头那 5 行。没有检测的帧写哨兵行 `id,0,0,0,0,0.000`。

**画框显示**（非 `--no-show`；`--no-show` 跳过画框和显示，只跑推理与写 CSV）：

- `drawDetections` 对每个 `Detection` 构造 `cv::Rect(x, y, w, h)`，画红色框（线宽 2），框左上角上方写 `person: %.2f`；
- `adjustSize`：画面宽度 1280 没有超过 1280，不缩放；
- `cv::imshow` + `cv::waitKey(1)`。

**计时**：这一帧是循环第一帧，报告标为 `Cold Start`；之后帧标为 `Steady State`。每帧结束时 `StageTimeTracker` 打印：

```text
EndToEnd
  Read
  InferChain
    Preprocess    ← 二、三
    Reason        ← 四
    Postprocess   ← 五、六、七
  Draw
  DisplayNWait
```

打印完清空累计，进入下一帧

---

## 九、帧 0 结束，帧 1 出发

`id++` → 1，循环继续。上一帧留下的东西：

| 状态 | 帧 1 怎么用 |
|---|---|
| `lb_cached_ = true`、`lb_source_size_ = 1280×720` | 帧 1 尺寸不变 → **跳过 LetterBox 参数计算**，直接用 `scale=0.5, pad=(0,140)` |
| `resized_` / `letterbox_img_` / `blob_` / `outs_` 成员缓冲 | 复用同一块内存，不重新分配 |
| `StageTimeTracker` 累计值 | 每帧打印后已清空 |
| `id` | 递增；读到文件尾或空帧时 `read` 返回 false，循环结束 |

帧 1 的过程完全一样，只是它留在 CSV 里的第一行是 `1,473,2,570,704,0.868`。
