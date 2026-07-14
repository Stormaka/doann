"""Train the website EWS Random Forest on CSEDM-compatible activity features."""
from pathlib import Path
import json, joblib, pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.pipeline import Pipeline
from sklearn.model_selection import StratifiedKFold, cross_val_score

ROOT=Path(__file__).parent
df=pd.read_csv(ROOT/'data/features_dataset.csv')
FEATURES=['n_total_events','n_compile_errors','n_run_events','compile_error_rate','session_count','unique_problems','avg_attempts_early']
X=df[FEATURES]; y=df['at_risk']
model=Pipeline([('imputer',SimpleImputer(strategy='median')),('clf',RandomForestClassifier(n_estimators=300,max_depth=6,class_weight='balanced',random_state=42))])
cv=StratifiedKFold(5,shuffle=True,random_state=42)
auc=cross_val_score(model,X,y,cv=cv,scoring='roc_auc')
model.fit(X,y)
artifact={'model':model,'features':FEATURES,'metadata':{'dataset':'CSEDM S19','samples':len(df),'cv_auc_mean':float(auc.mean()),'cv_auc_std':float(auc.std())}}
joblib.dump(artifact,ROOT/'results/ews_website_model.joblib')
(ROOT/'results/ews_website_model.json').write_text(json.dumps(artifact['metadata']|{'features':FEATURES},indent=2),encoding='utf-8')
print(json.dumps(artifact['metadata']))
