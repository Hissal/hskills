'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'trigger-eval-'));
const cli = path.resolve(__dirname, '../trigger.js');
const [first, second] = require('../models.json').map(model => model.label);
const line = text => new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const fake = path.join(dir, 'fake.js');
fs.writeFileSync(fake, `const prompt = process.argv.at(-1);
const mode = process.argv[2];
if (mode === 'broken') { console.log('bad json'); process.exit(0); }
if (mode === 'error') process.exit(1);
if (mode === 'codex-ambiguous' || mode === 'codex-failed') {
 console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:'echo /tmp/project/.agents/skills/fixture/SKILL.md',aggregated_output:'fixture',exit_code:mode === 'codex-failed'?1:0,status:mode === 'codex-failed'?'failed':'completed'}}));
 console.log(JSON.stringify({type:'turn.completed'})); process.exit(0);
}
if (mode === 'codex-multi') {
 // A failed command that does not name the entry point is not evidence either way.
 console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:"/bin/bash -lc 'ls missing'",aggregated_output:'',exit_code:2,status:'failed'}}));
 const files = prompt === 'yes 2' ? 'docs/agents/fixture.md .agents/skills/fixture/SKILL.md' : prompt === 'yes 3' ? 'docs/agents/fixture.md; cat .agents/skills/fixture/SKILL.md && cat x.md' : '.agents/skills/fixture/SKILL.md docs/agents/fixture.md';
 const output = prompt === 'yes 2' || prompt === 'yes 3' ? '# Facts\\n---\\nname: fixture\\n---\\nCount vowels.' : prompt.startsWith('yes') ? '---\\nname: fixture\\n---\\nCount vowels.\\n# Facts' : '# Facts';
 console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:"/bin/bash -lc 'cat "+files+"'",aggregated_output:output,exit_code:0,status:'completed'}}));
 console.log(JSON.stringify({type:'turn.completed'})); process.exit(0);
}
if (mode === 'codex-command') {
 // One command execution as Codex reports it: item.command is the argv joined
 // with POSIX shell quoting (shlex::try_join).
 console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:process.env.FAKE_COMMAND,aggregated_output:process.env.FAKE_OUTPUT ?? '---\\r\\nname: fixture\\r\\n---\\r\\nCount vowels.\\r\\n',exit_code:Number(process.env.FAKE_EXIT ?? 0),status:process.env.FAKE_EXIT ? 'failed' : 'completed'}}));
 console.log(JSON.stringify({type:'turn.completed'})); process.exit(0);
}
if (mode === 'claude-tool-error') {
 // An errored tool call other than Skill is not evidence either way; an errored Skill call is.
 const skill = prompt === 'skill error';
 console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',id:'t1',name:skill?'Skill':'Bash',input:skill?{skill:'fixture'}:{command:'ls missing'}}]}}));
 console.log(JSON.stringify({type:'user',message:{content:[{type:'tool_result',tool_use_id:'t1',is_error:true,content:'Exit code 2'}]}}));
 if (prompt.startsWith('yes')) console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',id:'t2',name:'Skill',input:{skill:'fixture'}}]}}));
 console.log(JSON.stringify({type:'result',subtype:'success',is_error:false}));
 process.exit(0);
}
if (mode === 'codex') {
 if (prompt.startsWith('yes')) console.log(JSON.stringify({type:'item.completed',item:{type:'command_execution',command:"cat /tmp/project/.agents/skills/fixture/SKILL.md",aggregated_output:'---\\nname: fixture\\n---\\nCount vowels.',exit_code:0,status:'completed'}}));
 console.log(JSON.stringify({type:'turn.completed'})); process.exit(0);
}
if (mode === 'noise') {
 const fs = require('node:fs'); const file = __filename + '.counter';
 const n = fs.existsSync(file) ? Number(fs.readFileSync(file)) : 0;
 fs.writeFileSync(file,String(n+1));
 if (n % 2) { console.log(JSON.stringify({type:'result',subtype:'success'})); process.exit(0); }
}
if (mode === 'says') {
 const fired = prompt.includes('yes');
 if (fired) console.log(JSON.stringify({type:'assistant',message:{content:[{type:'tool_use',name:'Skill',input:{skill:'fixture'}}]}}));
 console.log(JSON.stringify({type:'result',subtype:'success',is_error:false,result:'Recommended: '+prompt}));
 process.exit(0);
}
if (mode === 'codex-says') {
 console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'first draft'}}));
 console.log(JSON.stringify({type:'item.completed',item:{type:'agent_message',text:'Recommended: '+prompt}}));
 console.log(JSON.stringify({type:'turn.completed'})); process.exit(0);
}
const fired = prompt.startsWith('yes');
console.log(JSON.stringify({type:'assistant',message:{content:fired?[{type:'tool_use',name:'Skill',input:{skill:'fixture'}}]:[{type:'text',text:'fixture'}]}}));
console.log(JSON.stringify({type:'result',subtype:'success',is_error:false}));`);
const config = {models:[{label:first,harness:'claude',model:'fake',command:[process.execPath,fake]},{label:second,harness:'claude',model:'fake',command:[process.execPath,fake]}],skills:[{name:'fixture',queries:[...['yes 1','yes 2','yes 3'].map(prompt=>({prompt,fire:true})),...['no 1','no 2','no 3'].map(prompt=>({prompt,fire:false}))]}]};
function run(extra=[]) {
 fs.writeFileSync(path.join(dir,'cases.json'), JSON.stringify(config));
 return spawnSync(process.execPath,[cli,path.join(dir,'cases.json'),...extra],{encoding:'utf8'});
}
try {
 const result = run();
 assert.equal(result.status,0,result.stderr);
 assert.match(result.stdout,line(`RESULT: fixture ${first} q1 fired`));
 assert.match(result.stdout,line(`RESULT: fixture ${second} q6 not fired`));
 assert.match(result.stdout,/SKILL: fixture pass/);
 console.log('ok: six queries on both eval models');
 const evalModels = config.models;
 for (const [models,message] of [
  [evalModels.slice(0,1),line(`need exactly the eval models ${first}, ${second}`)],
  [[...evalModels,{...evalModels[0],label:'Third'}],line(`need exactly the eval models ${first}, ${second}`)],
  [[evalModels[0],{...evalModels[1],harness:'opencode'}],/invalid or duplicate model/],
 ]) {
  config.models = models;
  const refused = run();
  assert.equal(refused.status,2,refused.stdout);
  assert.match(refused.stderr,message);
 }
 if (process.platform !== 'win32') {
  const bin = path.join(dir,'bin');
  const log = path.join(dir,'default-models.log');
  fs.mkdirSync(bin);
  for (const [name,event] of [['claude',{type:'result',subtype:'success',is_error:false}],['codex',{type:'turn.completed'}]])
   fs.writeFileSync(path.join(bin,name),`#!/usr/bin/env node
require('node:fs').appendFileSync(${JSON.stringify(log)},${JSON.stringify(name)}+' '+process.argv[process.argv.indexOf('--model')+1]+'\\n');
console.log(${JSON.stringify(JSON.stringify(event))});`,{mode:0o755});
  const {PATH} = process.env;
  const {queries} = config.skills[0];
  config.models = undefined;
  config.skills[0].queries = [{prompt:'no 1',fire:false}];
  process.env.PATH = bin+path.delimiter+PATH;
  const defaults = run();
  process.env.PATH = PATH;
  config.skills[0].queries = queries;
  assert.equal(defaults.status,0,defaults.stderr);
  assert.match(defaults.stdout,line(`MODEL: fixture ${first} pass`));
  assert.match(defaults.stdout,line(`MODEL: fixture ${second} pass`));
  assert.equal(fs.readFileSync(log,'utf8'),require('../models.json').map(({harness,model}) => `${harness} ${model}\n`).join(''));
 }
 config.models = evalModels;
 console.log('ok: the eval models are the default, and no other set of models is accepted');
 config.models[0].command = [process.execPath,fake,'noise'];
 const noise = run(['--repeat','2']);
 assert.equal(noise.status,2);
 assert.match(noise.stdout,line(`RESULT: fixture ${first} q1 inconclusive`));
 for (const mode of ['broken','error']) {
   config.models[0].command = [process.execPath,fake,mode];
   config.models[0].harness = mode === 'codex' ? 'codex' : 'claude';
   assert.equal(run().status,2,mode);
 }
 config.models[0].harness = 'codex';
 config.models[0].command = [process.execPath,fake,'codex'];
 assert.equal(run().status,0);
 config.models[0].command = [process.execPath,fake,'codex-multi'];
 config.skills[0].queries = config.skills[0].queries.slice(0,3);
 const multi = run();
 assert.equal(multi.status,0,multi.stdout);
 assert.match(multi.stdout,line(`RESULT: fixture ${first} q2 fired`));
 assert.match(multi.stdout,line(`RESULT: fixture ${first} q3 fired`));
 config.skills[0].queries = [{prompt:'no 1',fire:false}];
 assert.equal(run().status,2);
 const pwsh = '"C:\\\\Program Files\\\\PowerShell\\\\7\\\\pwsh.exe"';
 config.models[0].command = [process.execPath,fake,'codex-command'];
 config.skills[0].queries = [{prompt:'yes 1',fire:true}];
 for (const command of [
  pwsh+" -Command 'Get-Content .agents/skills/fixture/SKILL.md'",
  pwsh+" -NoProfile -Command 'gc .agents/skills/fixture/SKILL.md'",
  "powershell.exe -c 'type .agents/skills/fixture/SKILL.md'",
  "pwsh -Command 'cat .agents/skills/fixture/SKILL.md'",
  pwsh+" -Command 'Get-Content .agents/skills/fixture/SKILL.md; Get-Content docs/agents/fixture.md; Get-Content ProjectSettings/ProjectVersion.txt'",
  pwsh+" -Command 'Get-Content docs/agents/fixture.md && Get-Content C:/project/.agents/skills/fixture/SKILL.md'",
  pwsh+' -Command "Get-Content .agents\\\\skills\\\\fixture\\\\SKILL.md"',
  pwsh+' -Command "Get-Content -LiteralPath \'C:\\\\project\\\\.agents\\\\skills\\\\fixture\\\\SKILL.md\' -Raw"',
  pwsh+' -Command "Get-Content -LiteralPath \'C:/project/.agents/skills/fixture/SKILL.md\'; Get-Content -LiteralPath \'C:/project/docs/agents/fixture.md\'"',
  pwsh+" -Command 'Get-Content -Path .agents/skills/fixture/SKILL.md'",
  pwsh+" -Command 'gc -Raw .agents/skills/fixture/SKILL.md'",
 ]) {
  process.env.FAKE_COMMAND = command;
  const read = run();
  assert.equal(read.status,0,command+'\n'+read.stdout);
  assert.match(read.stdout,line(`RESULT: fixture ${first} q1 fired`),command);
 }
 for (const command of [
  pwsh+" -Command 'Get-Content .agents/skills/fixture/SKILL.md | Select-String name'",
  pwsh+" -Command 'Get-ChildItem .agents/skills/fixture/SKILL.md'",
  pwsh+" -Command 'Get-Content -Tail 3 .agents/skills/fixture/SKILL.md'",
  pwsh+" -Command 'Get-Content -LiteralPath -Raw .agents/skills/fixture/SKILL.md'",
  pwsh+" -Command 'Get-Content .agents/skills/fixture/SKILL.md > copy.md'",
  pwsh+" -File 'Get-Content .agents/skills/fixture/SKILL.md'",
  "notpwsh.exe -Command 'Get-Content .agents/skills/fixture/SKILL.md'",
 ]) {
  process.env.FAKE_COMMAND = command;
  const lookalike = run();
  assert.equal(lookalike.status,2,command+'\n'+lookalike.stdout);
  assert.match(lookalike.stdout,line(`RESULT: fixture ${first} q1 inconclusive`),command);
 }
 const compound = "/bin/bash -lc 'pwd && git status --short && git branch --show-current && git remote -v && cat AGENTS.md && cat .agents/skills/fixture/SKILL.md && cat .agents/skills/verifying/SKILL.md'";
 for (const command of [
  compound,
  "/bin/bash -lc 'ls .agents/skills; rg -n fixture docs && cat .agents/skills/fixture/SKILL.md'",
 ]) {
  process.env.FAKE_COMMAND = command;
  const read = run();
  assert.equal(read.status,0,command+'\n'+read.stdout);
  assert.match(read.stdout,line(`RESULT: fixture ${first} q1 fired`),command);
 }
 for (const [command,output,exit] of [
  ["/bin/bash -lc 'git status --short && rm -rf dist && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'git checkout main && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'pwd && cat .agents/skills/fixture/SKILL.md | head -20'"],
  ["/bin/bash -lc 'git log --oneline > log.txt && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'echo $(touch x) && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'rm -f '\"'\"'a b'\"'\"' && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'eval rm x && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc '{ rm x; } && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'if true; then rm x; fi; cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc '/usr/bin/eval rm x && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'git -C . checkout other && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'python3 tools/setup.py && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'env python3 tools/setup.py && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'CI=1 python3 tools/setup.py && cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'cat docs/copy.md; exit 0; cat .agents/skills/fixture/SKILL.md'"],
  ["/bin/bash -lc 'ls .agents/skills/fixture && grep -n name .agents/skills/fixture/SKILL.md'"],
  [compound,undefined,'1'],
  [compound,'# Facts\nNo frontmatter here.'],
 ]) {
  process.env.FAKE_COMMAND = command;
  if (output === undefined) delete process.env.FAKE_OUTPUT; else process.env.FAKE_OUTPUT = output;
  if (exit === undefined) delete process.env.FAKE_EXIT; else process.env.FAKE_EXIT = exit;
  const lookalike = run();
  assert.equal(lookalike.status,2,command+'\n'+lookalike.stdout);
  assert.match(lookalike.stdout,line(`RESULT: fixture ${first} q1 inconclusive`),command);
 }
 delete process.env.FAKE_OUTPUT;
 delete process.env.FAKE_EXIT;
 // None of these spell the skill's folder; the output shows whether it was read.
 const fixtureBody = '---\nname: fixture\n---\nCount vowels.';
 const otherBody = '---\nname: other\n---\nCount fixture vowels.';
 for (const [command,output,exit,outcome,status] of [
  ["/bin/bash -lc 'cat .agents/skills/{other,fixture}/SKILL.md'",otherBody+'\n'+fixtureBody,undefined,'inconclusive',2],
  ["/bin/bash -lc 'git status --short; p=.agents/skills; cat \"$p\"/{other,fixture}/SKILL.md'",otherBody+'\n'+fixtureBody,undefined,'inconclusive',2],
  ["/bin/bash -lc 'cat .agents/skills/{other,fixture}/SKILL.md; cat missing.json'",otherBody+'\n'+fixtureBody,'1','inconclusive',2],
  [pwsh+" -Command 'Get-Content -Path $x'",fixtureBody,undefined,'inconclusive',2],
  ["/bin/bash -lc 'cat .agents/skills/{other,more}/SKILL.md'",otherBody,undefined,'not fired',1],
  ["/bin/bash -lc 'cat .agents/skills/{other,more}/SKILL.md'",otherBody,'1','not fired',1],
 ]) {
  process.env.FAKE_COMMAND = command;
  process.env.FAKE_OUTPUT = output;
  if (exit === undefined) delete process.env.FAKE_EXIT; else process.env.FAKE_EXIT = exit;
  const hidden = run();
  assert.match(hidden.stdout,line(`RESULT: fixture ${first} q1 ${outcome}`),command+'\n'+hidden.stdout);
  assert.equal(hidden.status,status,command+'\n'+hidden.stdout);
 }
 delete process.env.FAKE_OUTPUT;
 delete process.env.FAKE_EXIT;
 delete process.env.FAKE_COMMAND;
 config.models[0].harness = 'claude';
 config.models[0].command = [process.execPath,fake,'claude-tool-error'];
 config.skills[0].queries = [{prompt:'yes 1',fire:true},{prompt:'no 1',fire:false}];
 assert.equal(run().status,0);
 config.skills[0].queries = [{prompt:'skill error',fire:false}];
 assert.equal(run().status,2);
 config.models[0].harness = 'codex';
 config.skills[0].queries = [...['yes 1','yes 2','yes 3'].map(prompt=>({prompt,fire:true})),...['no 1','no 2','no 3'].map(prompt=>({prompt,fire:false}))];
 for (const mode of ['codex-ambiguous','codex-failed']) {
   config.models[0].command = [process.execPath,fake,mode];
   assert.equal(run().status,2,mode);
 }
 config.models[0].command = [process.execPath,fake,'codex'];
 config.skills[0].name = 'fixture-pack:fixture';
 config.skills[0].readName = 'fixture';
 config.models[1].harness = 'codex';
 config.models[1].command = [process.execPath,fake,'codex'];
 const plugin = run();
 assert.equal(plugin.status,0,plugin.stdout);
 assert.match(plugin.stdout,line(`RESULT: fixture-pack:fixture ${first} q1 fired`));
 config.skills[0].name = 'fixture';
 delete config.skills[0].readName;
 config.models[1].harness = 'claude';
 config.models[1].command = [process.execPath,fake];
 config.models[0].command = [process.execPath,fake];
 config.models[0].harness = 'claude';
 assert.equal(run().status,0);
 config.skills[0].queries[0].fire = false;
 config.skills[0].queries.pop();
 assert.equal(run().status,1);
 config.skills[0].queries.push({prompt:'extra',fire:false});
 assert.equal(run().status,2);
 const evidence = path.join(dir,'evidence');
 const capture = spawnSync(process.execPath,[path.join(__dirname,'plugin-fixture/capture.js'),evidence,'probe',process.execPath,'-e',"console.log('stdout'); console.error('stderr'); process.exitCode=3"],{encoding:'utf8'});
 assert.equal(capture.status,3);
 assert.equal(capture.stdout,'stdout\n');
 assert.equal(capture.stderr,'stderr\n');
 const metadata = fs.readdirSync(evidence).find(name=>name.endsWith('.json'));
 const prefix = path.join(evidence,metadata.slice(0,-5));
 assert.equal(JSON.parse(fs.readFileSync(prefix+'.json','utf8')).status,3);
 assert.equal(fs.readFileSync(prefix+'.stdout','utf8'),'stdout\n');
 assert.equal(fs.readFileSync(prefix+'.stderr','utf8'),'stderr\n');
 assert.equal(fs.statSync(prefix+'.stdout').mode & 0o777,0o600);
 const project = path.join(dir,'reset-project');
 fs.mkdirSync(project);
 fs.writeFileSync(path.join(project,'tracked.txt'),'baseline\n');
 const git = (...args) => assert.equal(spawnSync('git',['-c','user.name=t','-c','user.email=t@example.invalid',...args],{cwd:project}).status,0);
 git('init','-q'); git('add','-A'); git('commit','-q','-m','baseline');
 const resetEvidence = path.join(dir,'reset-evidence');
 const session = spawnSync(process.execPath,[path.join(__dirname,'plugin-fixture/capture.js'),'--reset',resetEvidence,'probe',process.execPath,'-e',"const fs=require('fs'); fs.writeFileSync('tracked.txt','changed\\n'); fs.mkdirSync('src'); fs.writeFileSync('src/new.txt','x'); console.log('ran')"],{cwd:project,encoding:'utf8'});
 assert.equal(session.status,0,session.stderr);
 assert.equal(session.stdout,'ran\n');
 const resetMeta = fs.readdirSync(resetEvidence).find(name=>name.endsWith('.json'));
 assert.deepEqual(JSON.parse(fs.readFileSync(path.join(resetEvidence,resetMeta),'utf8')).changes,[' M tracked.txt','?? src/']);
 assert.equal(spawnSync('git',['status','--porcelain'],{cwd:project,encoding:'utf8'}).stdout,'');
 assert.equal(fs.readFileSync(path.join(project,'tracked.txt'),'utf8'),'baseline\n');
 spawnSync(process.execPath,[path.join(__dirname,'plugin-fixture/capture.js'),resetEvidence,'probe',process.execPath,'-e',"require('fs').writeFileSync('kept.txt','x')"],{cwd:project});
 assert.ok(fs.existsSync(path.join(project,'kept.txt')));
 console.log('ok: modes, repeat noise, failures and validation');
 config.models = [
  {label:first,harness:'claude',model:'fake',command:[process.execPath,fake,'says']},
  {label:second,harness:'codex',model:'fake',command:[process.execPath,fake,'codex-says']},
 ];
 const query = {prompt:{claude:'/ask yes',codex:'$ask no'},says:{claude:['/ask'],codex:['$ask']},fire:true};
 config.skills = [{name:'fixture',queries:[query]}];
 let says = run();
 assert.match(says.stdout,line(`RESULT: fixture ${first} q1 fired; says all`));
 assert.match(says.stdout,line(`RESULT: fixture ${second} q1 not fired; says all`));
 assert.equal(says.status,1,says.stdout);
 Object.assign(query,{prompt:{claude:'/ask',codex:'$ask'},fire:false});
 says = run();
 assert.equal(says.status,0,says.stdout);
 query.says = ['Recommended','absent text'];
 says = run();
 assert.equal(says.status,1,says.stdout);
 assert.match(says.stdout,line(`RESULT: fixture ${first} q1 not fired; says missing "absent text"`));
 assert.match(says.stdout,line(`MODEL: fixture ${second} fail`));
 query.says = {claude:['/ask'],codex:['first draft']};
 assert.equal(run().status,1);
 query.prompt = {claude:'/ask'};
 says = run();
 assert.equal(says.status,2);
 assert.match(says.stderr,/no prompt for codex/);
 Object.assign(query,{prompt:'/ask',says:['/ask']});
 assert.equal(run().status,0);
 console.log('ok: per-harness prompts and required answer text');

 const streamFake = path.join(__dirname,'stream-fake.js');
 const captureJs = path.join(__dirname,'plugin-fixture/capture.js');
 const pause = ms => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)),0,0,ms);
 let markers = 0;
 const marker = () => path.join(dir,`marker-${++markers}`);
 const use = (id,name,input={},message=id) => ({type:'assistant',message:{id:message,content:[{type:'tool_use',id,name,input}]}});
 const output = (id,isError=false) => ({type:'user',message:{content:[{type:'tool_result',tool_use_id:id,is_error:isError,content:'ok'}]}});
 const load = id => [use(id,'Skill',{skill:'fixture'}),output(id)];
 const success = text => ({type:'result',subtype:'success',is_error:false,result:text || 'done'});
 function scripted(harness,steps,{says,wrap,cwd,name='fixture',readName}={}) {
  const scenario = path.join(dir,'scenario.json');
  fs.writeFileSync(scenario,JSON.stringify(steps));
  const command = [process.execPath,streamFake,scenario];
  config.models = [
   {label:first,harness,model:'fake',command:wrap ? [process.execPath,captureJs,...wrap,...command] : command},
   {label:second,harness:'claude',model:'fake',command:[process.execPath,fake]},
  ];
  config.skills = [{name,...(readName ? {readName} : {}),queries:[{prompt:'yes',fire:true,...(says ? {says} : {})}]}];
  if (cwd) config.cwd = cwd; else delete config.cwd;
  const started = Date.now();
  const result = run();
  return {outcome:result.stdout.match(new RegExp(`RESULT: ${name} ${first} q1 (.*)`))?.[1],ms:Date.now()-started,result};
 }
 {
  const late = marker(), orphan = marker();
  const fired = scripted('claude',[{later:[1500,orphan]},...load('s1'),{wait:1500},{touch:late},success()]);
  assert.equal(fired.outcome,'fired',fired.result.stdout+fired.result.stderr);
  pause(2500);
  assert.ok(!fs.existsSync(late),'the harness ran on after the load');
  assert.ok(!fs.existsSync(orphan),'the harness\'s child ran on after the load');
 }

 for (const [name,input] of [
  ['Write',{file_path:'notes.md'}],['Edit',{file_path:'a.js'}],['WebFetch',{url:'https://example.invalid'}],['WebSearch',{query:'x'}],
  ['Bash',{command:'npm test'}],['Bash',{command:'echo x > notes.md'}],['Bash',{command:'rm -rf build'}],['Bash',{command:'git commit -m wip'}],
  ['Bash',{command:'cd app && dotnet build'}],['Bash',{command:'curl -s https://example.invalid'}],['Bash',{command:'sed -i s/a/b/ x.txt'}],
  ['PowerShell',{command:'Set-Content notes.md x'}],['PowerShell',{command:'& "C:\\Program Files\\Unity\\Editor\\Unity.exe" -batchmode -quit'}],
 ]) {
  const stopped = scripted('claude',[use('t1',name,input),output('t1'),...load('s1'),success()]);
  assert.equal(stopped.outcome,'not fired',`${name} ${JSON.stringify(input)}\n${stopped.result.stdout}`);
 }
 for (const [name,input] of [
  ['Read',{file_path:'AGENTS.md'}],['Grep',{pattern:'x'}],['Glob',{pattern:'**/*.md'}],['TodoWrite',{todos:[]}],
  ['Bash',{command:'rg -n cart src'}],['Bash',{command:'git log --oneline -5 && git status'}],['Bash',{command:'ls -la .claude/skills 2>/dev/null | head -5'}],
  ['Bash',{command:'find . -name "*.md" > /dev/null'}],['Bash',{command:'echo "a > b; rm x"'}],['Bash',{command:'npm ls --depth 0'}],
  ['PowerShell',{command:'Get-ChildItem -Recurse | Select-String cart'}],['PowerShell',{command:'Get-Content a.md *> $null'}],
 ]) {
  const went = scripted('claude',[use('t1',name,input),output('t1'),...load('s1'),success()]);
  assert.equal(went.outcome,'fired',`${name} ${JSON.stringify(input)}\n${went.result.stdout}`);
 }
 {
  const parallel = scripted('claude',[use('t1','Write',{file_path:'x'},'m1'),use('s1','Skill',{skill:'fixture'},'m1'),output('t1'),output('s1'),success()]);
  assert.equal(parallel.outcome,'fired',parallel.result.stdout);
 }
 {
  const late = marker();
  const settled = scripted('claude',[use('t1','Bash',{command:'npm test'}),{wait:6000},{touch:late},output('t1'),...load('s1'),success()]);
  assert.equal(settled.outcome,'not fired',settled.result.stdout);
  assert.ok(settled.ms < 5000,`stopped after ${settled.ms} ms`);
 }

 {
  const reads = n => Array.from({length:n},(_,i)=>[use('r'+i,['Read','Bash','Glob','Grep'][i%4],i%4===1?{command:'git log -1'}:{}),output('r'+i)]).flat();
  const last = scripted('claude',[...reads(24),...load('s1'),success()]);
  assert.equal(last.outcome,'fired',last.result.stdout);
  const late = marker();
  const over = scripted('claude',[...reads(25),{wait:1500},{touch:late},...load('s1'),success()]);
  assert.equal(over.outcome,'not fired',over.result.stdout);
  pause(2000);
  assert.ok(!fs.existsSync(late),'the session ran on past the budget');
 }
 {
  const late = marker();
  const answered = scripted('claude',[...load('s1'),{wait:300},{touch:late},use('t1','Write',{file_path:'x'}),output('t1'),success('Recommended: x')],{says:['Recommended']});
  assert.equal(answered.outcome,'fired; says all',answered.result.stdout);
  assert.ok(fs.existsSync(late),'a says query was stopped early');
 }
 for (const steps of [
  [use('o1','Skill',{skill:'other'}),output('o1',true),use('t1','Write',{file_path:'x'}),output('t1'),success()],
  [{type:'permission_denied'},...load('s1'),success()],
  [use('t1','Read'),{type:'error',message:'overloaded'},...load('s1'),success()],
 ]) {
  const errored = scripted('claude',steps);
  assert.equal(errored.outcome,'inconclusive',JSON.stringify(steps)+'\n'+errored.result.stdout);
 }

 {
  const exec = (phase,id,command,out='') => ({type:'item.'+phase,item:{id,type:'command_execution',command,aggregated_output:out,exit_code:phase==='completed'?0:null,status:phase==='completed'?'completed':'in_progress'}});
  const read = id => [exec('started',id,"/bin/bash -lc 'cat .agents/skills/fixture/SKILL.md'"),exec('completed',id,"/bin/bash -lc 'cat .agents/skills/fixture/SKILL.md'",'---\nname: fixture\n---\nCount vowels.')];
  const turn = {type:'turn.completed'};
  const remove = '"C:\\\\Program Files\\\\PowerShell\\\\7\\\\pwsh.exe" -Command \'Remove-Item -Recurse Temp\'';
  const late = marker();
  const fired = scripted('codex',[...read('r1'),{wait:1500},{touch:late},turn]);
  assert.equal(fired.outcome,'fired',fired.result.stdout);
  pause(2000);
  assert.ok(!fs.existsSync(late),'the Codex session ran on after the read');
  for (const steps of [
   [{type:'item.completed',item:{id:'f1',type:'file_change',changes:[{path:'x',kind:'add'}],status:'completed'}},...read('r1'),turn],
   [{type:'item.started',item:{id:'w1',type:'web_search',query:'x'}},{type:'item.completed',item:{id:'w1',type:'web_search',query:'x'}},...read('r1'),turn],
   [exec('started','c1',"/bin/bash -lc 'npm install'"),exec('completed','c1',"/bin/bash -lc 'npm install'"),...read('r1'),turn],
   [exec('started','c1',remove),exec('completed','c1',remove),...read('r1'),turn],
  ]) {
   const stopped = scripted('codex',steps);
   assert.equal(stopped.outcome,'not fired',JSON.stringify(steps[0])+'\n'+stopped.result.stdout);
  }
  const running = scripted('codex',[exec('started','c1',"/bin/bash -lc 'dotnet test'"),{wait:6000},exec('completed','c1',"/bin/bash -lc 'dotnet test'"),...read('r1'),turn]);
  assert.equal(running.outcome,'not fired',running.result.stdout);
  assert.ok(running.ms < 5000,`stopped after ${running.ms} ms`);
  const overlap = scripted('codex',[read('r1')[0],exec('started','c1',"/bin/bash -lc 'rm -rf tmp'"),exec('completed','c1',"/bin/bash -lc 'rm -rf tmp'"),read('r1')[1],turn]);
  assert.equal(overlap.outcome,'fired',overlap.result.stdout);
  const hidden = (id,command,names) => [exec('started',id,command),exec('completed',id,command,names.map(name=>`---\nname: ${name}\n---\nBody.`).join('\n'))];
  const braces = "/bin/bash -lc 'cat .agents/skills/{other,fixture}/SKILL.md'";
  const wrote = {type:'item.completed',item:{id:'f1',type:'file_change',changes:[{path:'x',kind:'add'}],status:'completed'}};
  const removal = ['started','completed'].map(phase => exec(phase,'c1',"/bin/bash -lc 'rm -rf tmp'"));
  const [start,end] = hidden('h1',braces,['other','fixture']);
  for (const [name,steps,outcome,extra] of [
   ['a hidden read before a write',[start,end,wrote,turn],'inconclusive'],
   ['a hidden read still running at a write',[start,...removal,end,turn],'inconclusive'],
   ['a hidden read slower than the settle time',[start,...removal,{wait:2500},end,turn],'inconclusive'],
   ['a hidden read in a mutating command',[...hidden('h1',"/bin/bash -lc 'npm test; cat .agents/skills/{other,fixture}/SKILL.md'",['other','fixture']),turn],'inconclusive'],
   ['a hidden read after a write',[wrote,start,end,turn],'not fired'],
   ['a read of another skill still running at a write',[start,...removal,hidden('h1',braces,['other'])[1],...read('r1'),turn],'not fired'],
   ['another skill read before a plain read',[...hidden('h1',braces,['other']),...read('r1'),turn],'fired'],
   ['a plain read shown again later',[...read('r1'),start,end,{type:'item.completed',item:{id:'m1',type:'agent_message',text:'Recommended: x'}},turn],'fired; says all',{says:['Recommended']}],
  ]) {
   const observed = scripted('codex',steps,extra);
   assert.equal(observed.outcome,outcome,name+'\n'+observed.result.stdout);
  }
  const commands = Array.from({length:24},(_,i)=>[exec('started','c'+i,"/bin/bash -lc 'rg -n cart src'"),exec('completed','c'+i,"/bin/bash -lc 'rg -n cart src'")]).flat();
  const budget = scripted('codex',[...commands,...read('r1'),turn]);
  assert.equal(budget.outcome,'fired',budget.result.stdout);
 }
 {
  const guidance = subject => `# Counting ${subject}\n\n` + ['Read the word aloud once.','Mark every match, accented ones included.','Count the marks, then count them again.','When the two counts differ, start over.','Report the count and the marked word.'].map(step => `- ${subject}: ${step}\n`).join('');
  const skillFile = (name,body) => `---\nname: ${name}\ndescription: Use when counting.\n---\n\n${body}`;
  const vowels = skillFile('fixture',guidance('vowels'));
  const consonants = skillFile('other',guidance('consonants'));
  const installed = (label,files) => {
   const project = path.join(dir,'installed-'+label);
   for (const [name,text] of Object.entries(files)) {
    fs.mkdirSync(path.join(project,'.agents/skills',name),{recursive:true});
    fs.writeFileSync(path.join(project,'.agents/skills',name,'SKILL.md'),text);
   }
   fs.mkdirSync(project,{recursive:true});
   return project;
  };
  const both = installed('both',{fixture:vowels,other:consonants});
  const windows = installed('windows',{fixture:vowels.replace(/\n/g,'  \r\n')});
  const short = installed('short',{fixture:skillFile('fixture','Count vowels.\n')});
  const misnamed = installed('misnamed',{fixture:consonants.replace(guidance('consonants'),guidance('vowels'))});
  const missing = installed('missing',{});
  const bash = text => `/bin/bash -lc '${text.replace(/'/g,`'"'"'`)}'`;
  const command = (text,out,exit=0) => ['started','completed'].map(phase => ({type:'item.'+phase,item:{id:'c1',type:'command_execution',command:bash(text),aggregated_output:phase==='completed'?out:'',exit_code:phase==='completed'?exit:null,status:phase==='started'?'in_progress':exit?'failed':'completed'}}));
  const write = {type:'item.completed',item:{id:'f1',type:'file_change',changes:[{path:'x',kind:'add'}],status:'completed'}};
  const turn = {type:'turn.completed'};
  const braces = 'cat .agents/skills/{other,fixture}/SKILL.md';
  const cases = [
   ['fired','braces',command(braces,consonants+vowels)],
   ['fired','pipes and quotes beside the read',command("cat .agents/skills/fixture/SKILL.md; git ls-files | grep -v '^\\.' | head -60",vowels+'README.md\n')],
   ['fired','a later step fails',command(braces+'; cat missing.json',consonants+vowels+'cat: missing.json: No such file or directory\n',1)],
   ['fired','a loop',command('for s in other fixture; do cat ".agents/skills/$s/SKILL.md"; done 2>/dev/null',consonants+vowels)],
   ['fired','a quoted word that is only an argument',command("rg -n 'rm (x); npm test' docs; "+braces,consonants+vowels)],
   ['fired','no frontmatter in the output',command('sed 1,4d .agents/skills/fixture/SKILL.md',guidance('vowels'))],
   ['fired','CRLF and trailing spaces in the output',command(braces,vowels.replace(/\n/g,' \r\n'))],
   ['fired','CRLF and trailing spaces in the installed file',command(braces,vowels),{cwd:windows}],
   ['fired','no newline at the end of the file',command('cat .agents/skills/{fixture,other}/SKILL.md',vowels.trimEnd()+consonants)],
   ['fired','still running at a write',[command(braces,vowels)[0],write,command(braces,vowels)[1]]],
   ['fired; says all','a query with says',[...command(braces,vowels),{type:'item.completed',item:{id:'m1',type:'agent_message',text:'Recommended: x'}}],{says:['Recommended']}],
   ['inconclusive','a line missing from the body',command(braces,vowels.replace(/.*start over.*\n/,''))],
   ['inconclusive','a short body',command(braces,skillFile('fixture','Count vowels.\n')),{cwd:short}],
   ['inconclusive','no installed file',command(braces,vowels),{cwd:missing}],
   ['inconclusive','an installed file that names another skill',command(braces,vowels),{cwd:misnamed}],
   ['inconclusive','a plugin skill beside a project skill of the same name',command(braces,vowels),{name:'pack:fixture',readName:'fixture'}],
   ['inconclusive','the folder named without the entry point',command('cat .agents/skills/fixture/*',vowels.replace(/.*start over.*\n/,''))],
   ...['npm test; '+braces,braces+'; rm -rf tmp',braces+' > notes.md','curl -s https://example.invalid; '+braces,braces+' && git checkout main',
    'if true; then rm x; fi; '+braces,'for f in a b; do rm "$f"; done; '+braces,'{ rm x; }; '+braces,'(rm x); '+braces,'echo $(touch x); '+braces,'echo `touch x`; '+braces,
    'eval rm x; '+braces,'ls | xargs rm; '+braces,'python3 tools/setup.py; '+braces,'timeout 60 npm test; '+braces,'./setup.sh; '+braces,'tools/setup.sh; '+braces,'$SETUP; '+braces,
    'git -C . checkout main; '+braces,'find . -name "*.tmp" -delete; '+braces,'echo \\"; rm x; echo \\"; '+braces,"echo it's; rm x; "+braces,
    'npm test; cat .agents/skills/fixture/SKILL.md'].map(text => ['inconclusive','in one command: '+text,command(text,consonants+vowels)]),
   ['inconclusive','a mutating step and no frontmatter',command('npm test; sed 1,4d .agents/skills/*/SKILL.md',guidance('vowels'))],
   ['not fired','only another skill',command('cat .agents/skills/{other,more}/SKILL.md',consonants)],
   ['not fired','after a write',[write,...command(braces,vowels)]],
  ];
  for (const [outcome,label,steps,extra] of cases) {
   const observed = scripted('codex',[...steps,turn],{cwd:both,...extra});
   assert.equal(observed.outcome,outcome,label+'\n'+observed.result.stdout+observed.result.stderr);
  }
 }
 {
  const project = path.join(dir,'stop-project');
  fs.mkdirSync(project);
  fs.writeFileSync(path.join(project,'tracked.txt'),'baseline\n');
  const git = (...args) => spawnSync('git',['-c','user.name=t','-c','user.email=t@example.invalid',...args],{cwd:project,encoding:'utf8'});
  git('init','-q'); git('add','-A'); git('commit','-q','-m','baseline');
  const evidence = path.join(dir,'stop-evidence');
  const late = marker(), orphan = marker();
  const wrapped = scripted('claude',[{touch:'tracked.txt'},{later:[1500,orphan]},...load('s1'),{wait:1500},{touch:late},success()],{wrap:['--reset',evidence,'claude'],cwd:project});
  assert.equal(wrapped.outcome,'fired',wrapped.result.stdout+wrapped.result.stderr);
  pause(2500);
  assert.ok(!fs.existsSync(late),'the wrapped harness ran on after the load');
  assert.ok(!fs.existsSync(orphan),'the wrapped harness\'s child ran on after the load');
  const metadata = fs.readdirSync(evidence).find(name=>name.endsWith('.json'));
  const recorded = JSON.parse(fs.readFileSync(path.join(evidence,metadata),'utf8'));
  assert.ok(recorded.stopped,JSON.stringify(recorded));
  assert.deepEqual(recorded.changes,[' M tracked.txt']);
  assert.match(fs.readFileSync(path.join(evidence,metadata.slice(0,-5)+'.stdout'),'utf8'),/"name":"Skill"/);
  assert.equal(git('status','--porcelain').stdout,'');
 }
 if (process.platform !== 'win32') {
  const stuck = path.join(dir,'stuck-wrapper.js');
  fs.writeFileSync(stuck,`const {spawn}=require('child_process');
const child=spawn(process.argv[2],process.argv.slice(3),{stdio:['ignore','pipe','inherit'],detached:true});
require('fs').writeFileSync(process.env.TRIGGER_EVAL_STOP+'.wrapper',process.pid+' '+child.pid);
child.stdout.pipe(process.stdout);`);
  const late = marker();
  process.env.TRIGGER_EVAL_STOP_GRACE_MS = '300';
  const scenario = path.join(dir,'scenario.json');
  fs.writeFileSync(scenario,JSON.stringify([...load('s1'),{wait:2000},{touch:late},success()]));
  config.models = [
   {label:first,harness:'claude',model:'fake',command:[process.execPath,stuck,process.execPath,streamFake,scenario]},
   {label:second,harness:'claude',model:'fake',command:[process.execPath,fake]},
  ];
  config.skills = [{name:'fixture',queries:[{prompt:'yes',fire:true}]}];
  delete config.cwd;
  const result = run();
  delete process.env.TRIGGER_EVAL_STOP_GRACE_MS;
  assert.match(result.stdout,line(`RESULT: fixture ${first} q1 fired`),result.stdout+result.stderr);
  pause(2500);
  assert.ok(!fs.existsSync(late),'the stuck wrapper\'s harness ran on after the force kill');
 }
 console.log('ok: sessions stop once their firing is known');
 console.log('ok: a whole body in the output of a command that cannot mutate is the load');
} finally { fs.rmSync(dir,{recursive:true,force:true}); }
require('./required-cases/test.js');
require('./scope.js');
require('./isolate.js');
require('./gate.js');
require('./trusted-runs.js');
require('./tool-library.js');
require('./check-instalments.js');
require('./push-checks.js');
require('./setup-updates.js');
require('./case-tools.js');
require('./test-runners.js');
