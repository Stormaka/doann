"""Independent validation on JorGPT (CC BY 4.0, DOI 10.5281/zenodo.18981627)."""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from scipy.stats import pearsonr, spearmanr, wilcoxon, mannwhitneyu
from sklearn.metrics import cohen_kappa_score, mean_absolute_error, mean_squared_error

ROOT=Path(__file__).parent
SOURCE=ROOT/'external/jorgpt/dataset_en.csv'
OUT=ROOT/'results/jorgpt_validation'
OUT.mkdir(parents=True,exist_ok=True)
df=pd.read_csv(SOURCE)

def band(x):
    return pd.cut(x,[-.01,4.999,6.999,8.499,10.001],labels=['fail','pass','good','excellent']).astype(str)

rows=[]
for label,col in [('DeepSeek','deepseek_grade'),('Qwen','qwen_grade'),('Gemini','gemini_grade'),('Judge','judge_grade')]:
    d=df[['teacher_grade',col]].dropna()
    human=d.teacher_grade.astype(float); model=d[col].astype(float)
    pr,pp=pearsonr(human,model); sr,sp=spearmanr(human,model)
    try: w,wp=wilcoxon(model,human)
    except ValueError: w,wp=np.nan,np.nan
    u,up=mannwhitneyu(model,human,alternative='two-sided')
    rows.append({'model':label,'n':len(d),'pearson_r':pr,'pearson_p':pp,'spearman_rho':sr,'spearman_p':sp,
      'cohen_kappa_4level':cohen_kappa_score(band(human),band(model)),'cohen_kappa_exact_grade':cohen_kappa_score(human.round(),model.round()),
      'mae':mean_absolute_error(human,model),'rmse':mean_squared_error(human,model)**.5,
      'exact_agreement':float(np.mean(np.isclose(human,model))),'within_1_point':float(np.mean(np.abs(human-model)<=1)),
      'mean_bias':float((model-human).mean()),'wilcoxon_p_paired':wp,'mann_whitney_p_unpaired':up})

result=pd.DataFrame(rows).sort_values('pearson_r',ascending=False)
result.to_csv(OUT/'model_metrics.csv',index=False)
summary={'source':{'name':'JorGPT multilingual human and multi-LLM grading dataset','doi':'10.5281/zenodo.18981627','license':'CC BY 4.0','checksum_md5':'196825ce723a632b1b117efc187b0147'},
 'scope':{'responses':int(len(df)),'students':int(df.student_anom_id.nunique()),'questions':int(df.question_id.nunique()),'language':'English'},
 'metrics':json.loads(result.to_json(orient='records'))}
(OUT/'summary.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2),encoding='utf-8')

cols=['model','n','pearson_r','spearman_rho','cohen_kappa_4level','mae','rmse','exact_agreement','within_1_point','mean_bias','wilcoxon_p_paired']
table=['| '+' | '.join(cols)+' |','|'+'|'.join(['---']*len(cols))+'|']
for _,r in result[cols].iterrows(): table.append('| '+' | '.join(str(int(v)) if c=='n' else (str(v) if c=='model' else f'{float(v):.4f}') for c,v in zip(cols,r))+' |')
lines=['# Kiểm định độc lập Human–LLM trên JorGPT','',f"- {len(df):,} câu trả lời; {df.student_anom_id.nunique()} sinh viên ẩn danh; {df.question_id.nunique()} câu hỏi.",'- Điểm thang 0–10; nguồn CC BY 4.0; DOI `10.5281/zenodo.18981627`.','- Đây là dữ liệu môn CNTT dạng câu trả lời mở, không phải bài nộp code NEU.','',*table,'','Wilcoxon là kiểm định chính cho cặp điểm trên cùng câu trả lời. Mann–Whitney chỉ được báo cáo để tương thích kế hoạch cũ nhưng không phù hợp bằng kiểm định ghép cặp.']
(OUT/'REPORT.md').write_text('\n'.join(lines),encoding='utf-8')
print(result.to_string(index=False))
