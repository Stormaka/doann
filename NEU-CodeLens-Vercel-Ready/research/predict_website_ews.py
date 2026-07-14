from pathlib import Path
import sys,json,joblib,pandas as pd
artifact=joblib.load(Path(__file__).parent/'results/ews_website_model.joblib')
rows=json.load(sys.stdin)
X=pd.DataFrame(rows).reindex(columns=artifact['features'])
probs=artifact['model'].predict_proba(X)[:,1].tolist()
json.dump({'probabilities':probs,'metadata':artifact['metadata']},sys.stdout)
