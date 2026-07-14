# Kiểm định độc lập Human–LLM trên JorGPT

- 3,041 câu trả lời; 79 sinh viên ẩn danh; 50 câu hỏi.
- Điểm thang 0–10; nguồn CC BY 4.0; DOI `10.5281/zenodo.18981627`.
- Đây là dữ liệu môn CNTT dạng câu trả lời mở, không phải bài nộp code NEU.

| model | n | pearson_r | spearman_rho | cohen_kappa_4level | mae | rmse | exact_agreement | within_1_point | mean_bias | wilcoxon_p_paired |
|---|---|---|---|---|---|---|---|---|---|---|
| Judge | 3041 | 0.8324 | 0.8307 | 0.4074 | 1.2098 | 1.5359 | 0.0589 | 0.5133 | 0.2604 | 0.0000 |
| Gemini | 3041 | 0.8145 | 0.8071 | 0.4013 | 1.2197 | 1.5697 | 0.0441 | 0.4913 | 0.0606 | 0.6282 |
| DeepSeek | 3041 | 0.8125 | 0.8012 | 0.2499 | 1.3875 | 1.6892 | 0.0296 | 0.4025 | -0.5549 | 0.0000 |
| Qwen | 3041 | 0.7850 | 0.7862 | 0.3318 | 1.6058 | 2.0983 | 0.0483 | 0.4137 | 1.2765 | 0.0000 |

Wilcoxon là kiểm định chính cho cặp điểm trên cùng câu trả lời. Mann–Whitney chỉ được báo cáo để tương thích kế hoạch cũ nhưng không phù hợp bằng kiểm định ghép cặp.