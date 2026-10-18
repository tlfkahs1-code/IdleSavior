import json
from datetime import datetime, timezone, timedelta
from pathlib import Path
root=Path(__file__).resolve().parents[3]
path=root/'outputs/character-final-zips/status.json'
data=json.loads(path.read_text(encoding='utf-8'))
now=datetime.now(timezone(timedelta(hours=9))).isoformat()
t=next(t for t in data['targets'] if t['id']=='chrome-game-ui-polish')
t.update(status='ui_corrections_resumed',usageLimitResumeSent=True,usageLimitResumeSentAt=now,lastCheckedAt=now,lastObservedState='Sent one authorized continuation after reset; ChatGPT visibly working on UI v2_1 packaging and optimization QA.')
t.setdefault('usageLimitResumeHistory',[]).append({'resetAt':t.get('usageResetAt'),'sentAt':now})
data['localIntegration']={'authorized':True,'authorizedAt':'2026-10-12','status':'in_progress','project':str(root/'outputs/IdleSavior'),'packs':['Priest_SD_Animation_Pack.zip','SwordSaint_SD_Animation_Pack.zip','Raphael_Tier10_24motions_268frames.zip','IdleSavior_Premium_UI_Kit_v2.zip'],'completed':['SQLite and code backup with integrity ok','Native RGBA resources and split effects validated','Separate normal classes and server recruitment verified','Live timeline/Phaser/portrait and premium UI wired'],'remaining':['Unified battle regression tests','Restart local game server and verify real UI','Browser animation/scale/timing verification','Document final applied scope and limits'],'saveBackup':str(root/'outputs/IdleSavior/backups/recent-packs-20261012'),'sourceNote':'UI v2 live adapter avoids broken demo renderer; v2_1 monitor remains independent; existing saves and UUID items preserved.'}
data['updatedAt']=now
path.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print('Continuation and local integration recorded.')
