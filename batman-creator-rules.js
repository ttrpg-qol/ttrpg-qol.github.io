(() => {
  const allCommon = { category: 'common' };
  const allShadow = { category: 'shadows' };
  const names = value => value.split('|').map(x => `Way of ${x}`);
  const physical = names('ranged weapons|the melee|danger|investigation|physical prowess|the mechanic|piloting|survival');
  const specialized = names('silver|the arts|corporations|speech|investigation|medicine|piloting|psychology|science');
  const specialNoScience = specialized.filter(x => x !== 'Way of science');
  const flexible = names('ranged weapons|corporations|danger|investigation|escape|physical prowess|stealth|the jack of all trades');
  const physicalShadow = names('martial arts|courage|the target|justice|order');
  const specialShadow = ['Way of invention','Way of investigation (Shadows)','Way of anarchy','Way of crime'];
  const selectFrom = list => ({ category:'common', names:list });
  const wonder = attributes => ({category:'wonders', attributes});
  const commonScience = names('science|silver|the mechanic|speech');
  const map = {
    streets:{physical:Array(3).fill(selectFrom(physical)),specialized:Array(4).fill(selectFrom(specialized)),flexible:Array(3).fill(selectFrom(flexible))},
    shadows:{physical:[{category:'shadows',names:physicalShadow},allCommon,selectFrom(physical),selectFrom(physical)],specialized:[{category:'shadows',names:specialShadow},allCommon,selectFrom(commonScience),selectFrom(specialNoScience),selectFrom(specialNoScience)],flexible:[allShadow,allCommon,selectFrom(flexible),selectFrom(flexible)]},
    wonders:{physical:[wonder(['Strength','Dexterity','Perception','Constitution']),allCommon,selectFrom(physical)],specialized:[wonder(['Intelligence','Perception','Willpower']),allCommon,selectFrom(specialized),selectFrom(specialized),selectFrom(commonScience)],flexible:[wonder(),allCommon,selectFrom(names('ranged weapons|the melee|corporations|danger|investigation|escape|physical prowess|stealth|the jack of all trades'))]}
  };
  function lookup(name){return window.BATMAN_WAYS.find(w=>w.name===name)}
  function permittedMode(mode,w){return !!w && (mode==='wonders'||(mode==='shadows'&&w.category!=='wonders')||(mode==='streets'&&['common','superior common'].includes(w.category)))}
  function slotRules(c){return map[c.mode]?.[c.profile]||[]}
  function eligible(c,w,index){
    if(!permittedMode(c.mode,w))return false;
    const rule=slotRules(c)[index];
    if(!rule)return true;
    return w.category===rule.category&&(!rule.names||rule.names.includes(w.name))&&(!rule.attributes||rule.attributes.some(a=>w.name.endsWith(`(${a})`)));
  }
  function spent(c){
    const slots=slotRules(c), list=c.ways||[];
    return list.reduce((sum,w,i)=>{const entry=lookup(w.name);if(!entry)return sum;
      const purchased=(w.capacities||[]).filter(Boolean).length;
      const normal=(w.capacities||[]).reduce((total,cap,index)=>total+(cap?(entry.category==='common'&&i<slots.length&&index<2?1:2):0),0);
      if(entry.category!=='wonders')return sum+normal;
      return sum+2*purchased+2*(Number(w.extraLevels)||0)+2*(w.augmented||[]).filter(Boolean).length;
    },0);
  }
  function wonderBonus(c,attr){return (c.ways||[]).reduce((sum,w)=>{const entry=lookup(w.name);if(entry?.category!=='wonders'||!entry.name.endsWith(`(${attr})`))return sum;return sum+(w.capacities||[]).filter(Boolean).length+2*(Number(w.extraLevels)||0)+(w.augmented||[]).filter(Boolean).length},0)}
  const allStats=['Strength','Constitution','Dexterity','Intelligence','Perception','Willpower'];
  const fixedEffects={
    'Way of corporations':{4:['Intelligence','Willpower']}, 'Way of escape':{4:['Dexterity']},
    'Way of medicine':{4:['Intelligence']},'Way of piloting':{4:['Dexterity']},
    'Way of psychology':{4:['Perception']},'Way of science':{4:['Intelligence']},
    'Way of speech':{4:['Willpower']},'Way of stealth':{4:['Perception']},
    'Way of the court of owls':{3:['Dexterity']},'Way of the detective':{4:['Perception']},
    'Way of the infiltrator':{4:['Dexterity']},'Way of the leader':{4:['Willpower']},
    'Way of investigation (Shadows)':{4:['Intelligence','Perception']},
    'Way of the target':{3:['Dexterity']},'Way of the criminal genius':{4:['Intelligence','Perception','Willpower']},
    'Way of the vigilante':{0:['Perception'],4:['Strength','Dexterity','Constitution']}
  };
  const choiceEffects={
    'Way of the jack of all trades':{4:{count:1,options:allStats,edge:true}},
    'Way of physical prowess':{4:{count:1,options:['Strength','Constitution','Dexterity'],edge:true}},
    'Way of the court of owls':{4:{count:2,options:allStats}},
    'Way of martial arts':{4:{count:2,options:['Strength','Dexterity','Constitution','Willpower']}},
    'Way of order':{4:{count:2,options:['Strength','Constitution','Willpower']}},
    'Way of courage':{3:{count:2,options:allStats,edge:true,edgeOnly:true}}
  };
  function choiceSpec(way,index){return choiceEffects[way]?.[index]||null}
  function characteristicBonus(c,attr){
    let total=wonderBonus(c,attr);
    for(const w of c.ways||[]){
      const chosen=w.capacities||[];const effects=fixedEffects[w.name]||{};
      for(const [index,list] of Object.entries(effects))if(chosen[Number(index)]&&list.includes(attr))total+=2;
      if(w.name==='Way of justice'&&chosen[2]&&chosen.filter(Boolean).length>=5&&attr==='Dexterity')total+=2;
      if(w.name==='Way of the champion (Constitution)'&&chosen[0]&&['Strength','Dexterity','Constitution'].includes(attr))total+=chosen.filter(Boolean).length+(Number(w.extraLevels)||0);
      for(const [index,spec] of Object.entries(choiceEffects[w.name]||{})){if(!spec.edgeOnly&&chosen[Number(index)]&&(w.statChoices?.[index]||[]).includes(attr))total+=2}
    }return total;
  }
  function characteristicEdges(c){
    const edges=new Set([c.edge]);
    const fixed={'Way of escape':'Dexterity','Way of medicine':'Intelligence','Way of psychology':'Perception','Way of science':'Intelligence','Way of speech':'Willpower','Way of stealth':'Perception'};
    for(const w of c.ways||[]){const chosen=w.capacities||[];if(fixed[w.name]&&chosen[4])edges.add(fixed[w.name]);if(w.name==='Way of the vigilante'&&chosen[0])edges.add('Perception');for(const [index,spec] of Object.entries(choiceEffects[w.name]||{}))if(spec.edge&&chosen[Number(index)])for(const a of w.statChoices?.[index]||[])if(a)edges.add(a)}return [...edges];
  }
  const notesRequired={
    'Way of the arts':{0:'chosen art form'},
    'Way of investigation':{1:'investigation specialty'},
    'Way of the jack of all trades':{1:'scientific specialty'},
    'Way of the melee':{1:'favorite melee weapon'},
    'Way of physical prowess':{1:'sporting specialty'},
    'Way of piloting':{2:'additional vehicle category'},
    'Way of the league of assassins':{0:'chosen light weapon'},
    'Way of the weapons master':{0:'chosen melee weapon'},
    'Way of the animal (Strength)':{0:'chosen animal',4:'chosen eligible animal power'},
    'Way of deflagration (Dexterity)':{0:'chosen energy type'},
    'Way of observation (Perception)':{0:'chosen sense',1:'second sense',4:'third sense'}
  };
  function requiredNote(way,index){return notesRequired[way]?.[index]||''}
  function sportEffect(c,type){return (c.ways||[]).some(w=>w.name==='Way of physical prowess'&&w.capacities?.[1]&&w.sportStat===type)}
  function prerequisite(c,entry){
    const level=1+(c.levels||[]).length;
    const rank=name=>{const way=(c.ways||[]).find(w=>w.name===name);return way?(way.capacities||[]).filter(Boolean).length+(Number(way.extraLevels)||0):0};
    const score=a=>Number(c.scores[a]||0)+Number(c.adjustments?.[a]||0)+characteristicBonus(c,a)+(c.disadvantage1==='Stupidity'||c.disadvantage2==='Stupidity'?(a==='Intelligence'?-2:0):0)+([c.disadvantage1,c.disadvantage2].includes('Weakness')&&c.weaknessAttribute===a?-2:0);
    const enough=list=>list.filter(n=>rank(n)>=3).length>=2||list.filter(n=>rank(n)>=2).length>=3;
    const n=entry.name;
    if(['Way of the court of owls','Way of the league of assassins'].includes(n))return {story:true,met:false};
    const tests={
      'Way of the chameleon':()=>enough(names('the arts|speech|corporations|psychology')),
      'Way of the detective':()=>rank('Way of investigation')>=3&&(rank('Way of danger')>=3||rank('Way of psychology')>=3),
      'Way of the infiltrator':()=>rank('Way of stealth')>=3&&names('the melee|danger|physical prowess|psychology').some(x=>rank(x)>=3),
      'Way of the leader':()=>level>=4&&score('Willpower')>=16,
      'Way of the protector':()=>level>=4,
      'Way of the strategist':()=>score('Intelligence')>=16&&enough(names('corporations|danger|speech|investigation|psychology|science')),
      'Way of the warrior':()=>enough(names('ranged weapons|the melee|danger|physical prowess|survival')),
      'Way of the agent of chaos':()=>rank('Way of anarchy')>=5,
      'Way of command':()=>true,
      'Way of the criminal genius':()=>rank('Way of crime')>=5,
      'Way of the vigilante':()=>rank('Way of justice')>=5,
      'Way of the visionary':()=>rank('Way of invention')>=5&&score('Intelligence')>=20,
      'Way of the weapons master':()=>rank('Way of martial arts')>=5&&(score('Strength')>=20||score('Dexterity')>=20||(score('Strength')>18&&score('Dexterity')>18))
    };
    return {story:false,met:tests[n]?tests[n]():!entry.prerequisite};
  }
  function validate(c,profiles){
    const issues=[];const add=(step,message)=>issues.push({step,message});const p=profiles[c.mode]?.[c.profile];if(!p)return [{step:1,message:'Choose a valid mode and profile.'}];
    if(!c.name.trim())add(1,'Enter a name.');
    if(!window.BATMAN_TRAITS[c.trait])add(1,'Choose a Trait.');
    if(!String(c.languages||'').trim())add(5,'Enter at least one language.');
    const ds=[c.disadvantage1,c.disadvantage2].filter(Boolean);
    if(ds.some(d=>!window.BATMAN_DISADVANTAGES[d]))add(1,'Select disadvantages from the list.');
    if(ds.length===2&&ds[0]===ds[1])add(1,'Choose two different disadvantages.');
    if(ds.some(d=>['Troubling appearance','Solitude'].includes(d))&&c.mode!=='wonders')add(1,'Troubling appearance and Solitude require a Way of wonders.');
    if(ds.includes('Weakness')&&!['Strength','Constitution','Dexterity'].includes(c.weaknessAttribute))add(1,'Choose the characteristic affected by Weakness.');
    const costs={8:0,10:1,12:2,14:3,16:5,18:10,20:15};let total=0;
    for(const a of ['Strength','Constitution','Dexterity','Intelligence','Perception','Willpower']){const v=Number(c.scores[a]);if(!(v in costs)||v>(c.mode==='streets'?18:20))add(2,`${a} has an invalid starting score for this mode.`);else total+=costs[v]}
    const budget=Number(c.budget),range=c.mode==='streets'?[14,18]:[18,24],available=budget+2*ds.length;
    if(!Number.isInteger(budget)||budget<range[0]||budget>range[1])add(2,`Base budget must be ${range[0]}–${range[1]}.`);
    if(total>available)add(2,`Starting characteristics exceed the budget by ${total-available} points.`);
    if(!p.edges.map(i=>['Strength','Constitution','Dexterity','Intelligence','Perception','Willpower'][i]).includes(c.edge))add(2,'Select an Edge permitted by the profile.');
    const attacks=['maBase','raBase','saBase'].map(k=>Number(c[k]));
    if(attacks.some(v=>!Number.isInteger(v)||v<0)||attacks.reduce((a,b)=>a+b,0)!==p.attack||(c.mode!=='wonders'&&attacks[2]!==0))add(3,`Allocate exactly ${p.attack} profile attack points to the permitted attacks.`);
    const ethics=Object.values(c.ethics).map(Number);if(ethics.some(v=>!Number.isInteger(v)||v<0||v>5))add(3,'Ethics scores must be whole numbers from 0 to 5.');
    else if(!c.levels.length&&ethics.reduce((a,b)=>a+b,0)!==2)add(3,'Distribute exactly 2 starting Ethics points.');
    const level=1+c.levels.length, slots=slotRules(c), capacityAvailable=p.cp+2*c.levels.length+(c.trait==='Adventurer'?2:0), totalCost=spent(c), used=[];
    c.ways.forEach((w,i)=>{const entry=lookup(w.name);if(!w.name){if(i<slots.length)add(4,`Choose initial Way ${i+1}.`);return}if(!entry){add(4,`Way ${i+1} is not in the catalog; choose a listed Way.`);return}if(!eligible(c,entry,i))add(4,`${entry.name} is not eligible for Way ${i+1} in this profile.`);
      if(used.includes(w.name)&&!['Way of corporations','Way of science'].includes(w.name))add(4,`${w.name} has been selected more than once.`);if(used.includes(w.name)&&['Way of corporations','Way of science'].includes(w.name)&&c.ways.slice(0,i).some(other=>other.name===w.name&&String(other.specialty||'').trim().toLowerCase()===String(w.specialty||'').trim().toLowerCase()))add(4,`Choose different specialties for each ${w.name}.`);used.push(w.name);
      if(['Way of corporations','Way of science'].includes(w.name)&&!String(w.specialty||'').trim())add(4,`Specify a specialty for ${w.name}.`);
      const chosen=(w.capacities||[]).map(Boolean);const count=chosen.filter(Boolean).length;
      (w.capacities||[]).forEach((value,j)=>{if(value&&value!==entry.abilities[j]?.name)add(4,`${entry.name}: the saved capacity in position ${j+1} is not a recognized selection.`);const note=requiredNote(w.name,j);if(value&&note&&!String(w.abilityNotes?.[j]||'').trim())add(4,`${entry.abilities[j].name}: enter the ${note}.`);const spec=choiceSpec(w.name,j),selected=w.statChoices?.[j]||[];if(value&&spec&&(selected.length!==spec.count||selected.some(a=>!spec.options.includes(a))||new Set(selected).size!==spec.count))add(4,`${entry.abilities[j].name}: choose ${spec.count} distinct characteristic${spec.count===1?'':'s'}.`)});
      if(w.name==='Way of the jack of all trades'&&chosen[0]){const borrowed=lookup(w.jackWay);if(!borrowed||borrowed.category!=='common'||['Way of silver','Way of the jack of all trades'].includes(borrowed.name))add(4,'Versatile: choose another common Way other than the Way of silver.');else if((['Way of science','Way of corporations'].includes(borrowed.name)||requiredNote(borrowed.name,0))&&!String(w.jackSpecialty||'').trim())add(4,'Versatile: specify the borrowed Way’s specialty or organization.');}
      if(w.name==='Way of physical prowess'&&chosen[1]&&!['Strength','Constitution','Dexterity','Melee attack','Ranged attack'].includes(w.sportStat))add(4,'Specialty: choose the associated sporting benefit.');
      if(w.name==='Way of physical prowess'&&chosen[4]&&['Strength','Constitution','Dexterity'].includes(w.sportStat)&&w.statChoices?.[4]?.[0]!==w.sportStat)add(4,'Professional training must improve the characteristic chosen for Specialty.');
      if(i>=slots.length&&!count)add(4,`Acquire a capacity in the additional ${w.name}, or remove the Way.`);
      if(entry.category==='wonders'){
        const mandatory=entry.abilities.findIndex(a=>a.mandatory);if(count&&!chosen[mandatory])add(4,`${w.name} requires its obligatory capacity first.`);
        const extra=Number(w.extraLevels)||0;const aug=(w.augmented||[]).filter(Boolean).length;
        if(!Number.isInteger(extra)||extra<0)add(4,`${w.name} has an invalid extra level count.`);
        if((extra||aug)&&!chosen[mandatory])add(4,`${w.name} needs its obligatory capacity before extra powers.`);
        if(count+extra>Math.min(5,level))add(4,`${w.name} cannot exceed level ${Math.min(5,level)}.`);
        if(aug&&count+extra<5)add(4,`${w.name} needs 5 levels before Augmented Power Capacities.`);
        (w.augmented||[]).forEach((v,j)=>{if(v&&!chosen[j])add(4,`Acquire ${entry.abilities[j]?.name} before augmenting it.`)});
      }else{
        chosen.forEach((v,j)=>{if(v&&chosen.slice(0,j).some(x=>!x))add(4,`${w.name}: acquire capacities in level order.`);if(v&&j+1>Math.max(2,level))add(4,`${w.name}: capacity level ${j+1} exceeds the allowed level.`)});
      }
      if(entry.category.startsWith('superior')&&count){const requirement=prerequisite(c,entry);if(requirement.story&&!w.prerequisiteConfirmed)add(4,`Confirm the story prerequisite for ${w.name}.`);else if(!requirement.story&&!requirement.met)add(4,`${w.name}: the stated prerequisites are not yet met.`);}
      const totalEthics=(a,b)=>Number(c.ethics[a])+Number(c.ethics[b]);const required={'Way of anarchy':totalEthics('Anarchy','Crime'),'Way of crime':totalEthics('Crime','Anarchy'),'Way of justice':totalEthics('Justice','Order'),'Way of order':totalEthics('Order','Justice'),'Way of the agent of chaos':Number(c.ethics.Anarchy),'Way of the criminal genius':Number(c.ethics.Crime),'Way of the vigilante':Number(c.ethics.Justice),'Way of command':Number(c.ethics.Order)};
      if(required[w.name]!==undefined&&(count>required[w.name]||(w.name==='Way of command'&&count>0&&count!==required[w.name])))add(4,`${w.name}: the Ethics score does not support ${count} capacity levels.`);
    });
    if(totalCost>capacityAvailable)add(4,`Capacity spending exceeds the available ${capacityAvailable} CP.`);
    if(totalCost===0)add(4,'Acquire at least one capacity.');
    if(!c.levels.length&&totalCost<capacityAvailable)add(4,`Spend the remaining ${capacityAvailable-totalCost} starting CP.`);
    const additional=c.ways.slice(slots.length).filter(w=>w.name).length;
    if(additional>Math.floor((level-1)/2))add(4,'Additional Ways are normally acquired at odd experience levels starting at level 3.');
    return issues;
  }
  window.BATMAN_CREATOR_RULES={slotRules,eligible,lookup,spent,wonderBonus,characteristicBonus,characteristicEdges,choiceSpec,requiredNote,sportEffect,prerequisite,validate};
})();
