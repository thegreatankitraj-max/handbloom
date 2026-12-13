(function(){
"use strict";
var $=function(s){return document.querySelector(s)};
var reduce=matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- state shared by valley, audio and sheet ---------- */
var env={hover:false,panel:false};

/* ---------- ambient sound ---------- */
var actx=null,master=null,lp=null,soundOn=false;
function initAudio(){
  var AC=window.AudioContext||window.webkitAudioContext;
  if(!AC)return false;
  actx=new AC();master=actx.createGain();master.gain.value=0;
  lp=actx.createBiquadFilter();lp.type="lowpass";lp.frequency.value=900;
  lp.connect(master);master.connect(actx.destination);
  [[110,0],[164.81,3],[220,-4],[329.63,5],[440,-2]].forEach(function(p,i){
    var o=actx.createOscillator();o.type=i<2?"sine":"triangle";o.frequency.value=p[0];o.detune.value=p[1];
    var g=actx.createGain();g.gain.value=[.5,.35,.22,.12,.06][i];
    var lfo=actx.createOscillator();lfo.frequency.value=.05+i*.021;
    var lg=actx.createGain();lg.gain.value=g.gain.value*.5;
    lfo.connect(lg);lg.connect(g.gain);o.connect(g);g.connect(lp);o.start();lfo.start();
  });
  return true;
}
function syncAudio(){
  if(!actx)return;
  var muffled=env.hover||env.panel;
  lp.frequency.setTargetAtTime(muffled?320:900,actx.currentTime,.4);
  master.gain.setTargetAtTime(soundOn?.1:0,actx.currentTime,.5);
}
var soundBtn=$("#sound");
soundBtn.addEventListener("click",function(){
  if(!actx&&!initAudio())return;
  if(actx.resume)actx.resume();
  soundOn=!soundOn;
  soundBtn.setAttribute("aria-pressed",String(soundOn));
  syncAudio();
});

/* ---------- night valley ---------- */
(function(){
  var cv=$("#valley"),ctx=cv.getContext("2d");
  var W=0,H=0,DPR=1,F=600,cx=0,cy=0;
  function resize(){
    DPR=Math.min(window.devicePixelRatio||1,1.75);W=innerWidth;H=innerHeight;
    cv.width=Math.round(W*DPR);cv.height=Math.round(H*DPR);
    ctx.setTransform(DPR,0,0,DPR,0,0);
    F=Math.max(W,H*1.2)*.55;cx=W/2;cy=H*.46;
  }
  addEventListener("resize",resize);resize();
  var small=Math.min(innerWidth,innerHeight)<700||innerWidth<820;
  var NF=small?850:1700,NL=small?500:1100,ND=small?50:100,ZL=60,T=NF+NL;
  var cols=["255,179,107","255,111,168","127,230,212","255,236,200"];
  function sprite(c,petals){
    var s=96,k=document.createElement("canvas");k.width=k.height=s;var g=k.getContext("2d"),r=s/2;
    var gr=g.createRadialGradient(r,r,0,r,r,r);
    gr.addColorStop(0,"rgba("+c+",.95)");gr.addColorStop(.25,"rgba("+c+",.42)");gr.addColorStop(1,"rgba("+c+",0)");
    g.fillStyle=gr;g.fillRect(0,0,s,s);
    if(petals){
      g.fillStyle="rgba("+c+",.85)";
      for(var i=0;i<6;i++){var a=i*Math.PI/3;g.beginPath();g.ellipse(r+Math.cos(a)*s*.16,r+Math.sin(a)*s*.16,s*.1,s*.055,a,0,7);g.fill();}
      g.fillStyle="rgba(255,250,235,.95)";g.beginPath();g.arc(r,r,s*.05,0,7);g.fill();
    }
    return k;
  }
  var spr=cols.map(function(c){return sprite(c,true)});
  var leaf=sprite("70,190,165",false);
  var X=new Float32Array(T),Y=new Float32Array(T),Z=new Float32Array(T),S=new Float32Array(T),P=new Float32Array(T),K=new Uint8Array(T);
  function g3(){return(Math.random()+Math.random()+Math.random()-1.5)/1.5}
  for(var i=0;i<T;i++){
    var isLeaf=i>=NF,side=Math.random()<.5?-1:1;
    var x=side*(.9+Math.abs(g3())*(isLeaf?9:8)+Math.random()*1.6),z=Math.random()*ZL;
    X[i]=x;Z[i]=z;
    Y[i]=-1.35+.055*x*x+Math.sin(x*.7+z*.2)*.25+(isLeaf?-.08:Math.random()*.18);
    S[i]=isLeaf?.1+Math.random()*.16:.07+Math.random()*.16;
    P[i]=Math.random();K[i]=Math.floor(Math.random()*4);
  }
  var dx=new Float32Array(ND),dy=new Float32Array(ND),dr=new Float32Array(ND),dv=new Float32Array(ND);
  for(var d=0;d<ND;d++){dx[d]=Math.random()*W;dy[d]=Math.random()*H;dr[d]=.6+Math.random()*1.6;dv[d]=4+Math.random()*10}
  var mx=.5,my=.5,pxm=-9999,pym=-9999,smx=.5,smy=.5;
  addEventListener("pointermove",function(e){mx=e.clientX/W;my=e.clientY/H;pxm=e.clientX;pym=e.clientY});
  document.addEventListener("pointerleave",function(){pxm=pym=-9999});
  var extra=0,camZ=0,disp=0,speedMul=1,lastTouchY=null;
  addEventListener("wheel",function(e){
    if(env.panel)return;
    extra=Math.max(-14,Math.min(14,extra+Math.max(-3,Math.min(3,e.deltaY*.012))));
  },{passive:true});
  addEventListener("touchstart",function(e){lastTouchY=e.touches[0].clientY},{passive:true});
  addEventListener("touchmove",function(e){
    if(env.panel||lastTouchY===null)return;
    var y=e.touches[0].clientY;extra=Math.max(-14,Math.min(14,extra+(lastTouchY-y)*.06));lastTouchY=y;
  },{passive:true});
  function sm(a,b,x){var t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t)}
  var last=performance.now(),t0=last,shown=false;
  function frame(now){
    var dt=Math.min(.05,(now-last)/1000);last=now;var t=(now-t0)/1000;
    var targetDisp=env.hover?1:(env.panel?.22:0);
    var targetSpeed=env.hover?0:(env.panel?.25:1);
    if(reduce){targetSpeed*=.25}
    disp+=(targetDisp-disp)*Math.min(1,dt*(env.hover?1.6:1.2));
    speedMul+=(targetSpeed-speedMul)*Math.min(1,dt*2);
    extra*=Math.exp(-dt*2.2);
    var vel=(1.4+extra)*speedMul;camZ+=vel*dt;
    smx+=(mx-smx)*Math.min(1,dt*3);smy+=(my-smy)*Math.min(1,dt*3);
    var camX=Math.sin(t*.11)*1.2+(smx-.5)*1.3,camY=.1+(.5-smy)*.5;
    var speedN=Math.min(1,Math.abs(vel)/8);
    ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;
    ctx.fillStyle="#000";ctx.fillRect(0,0,W,H);
    var hg=ctx.createRadialGradient(cx,cy,0,cx,cy,Math.max(W,H)*.6);
    hg.addColorStop(0,"rgba(40,70,80,.2)");hg.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=hg;ctx.fillRect(0,0,W,H);
    ctx.globalCompositeOperation="lighter";
    for(var r=0;r<5;r++){
      var x0=W*(.12+.19*r)+Math.sin(t*.12+r*1.7)*40,gr=ctx.createLinearGradient(x0,0,x0+180,H*.8);
      gr.addColorStop(0,"rgba(255,230,190,"+(.05+.02*Math.sin(t*.4+r))+")");gr.addColorStop(1,"rgba(255,230,190,0)");
      ctx.fillStyle=gr;ctx.beginPath();ctx.moveTo(x0,0);ctx.lineTo(x0+90,0);ctx.lineTo(x0+360,H*.8);ctx.lineTo(x0+150,H*.8);ctx.closePath();ctx.fill();
    }
    var R=170;
    for(var i=0;i<T;i++){
      var dz=((Z[i]-camZ)%ZL+ZL)%ZL;if(dz<.7)continue;
      var k=F/dz,sx=cx+(X[i]-camX)*k,sy=cy-(Y[i]-camY)*k;
      if(disp>.001){
        var a=Math.atan2(sy-cy,sx-cx),rad=disp*(50+P[i]*280);
        sx+=Math.cos(a)*rad+Math.sin(t*.6+P[i]*30)*14*disp;sy+=Math.sin(a)*rad+Math.cos(t*.5+P[i]*20)*14*disp;
      }
      var glow=0,ddx=sx-pxm,ddy=sy-pym,dd2=ddx*ddx+ddy*ddy;
      if(dd2<R*R){var dist=Math.sqrt(dd2)||1,f=1-dist/R;glow=f;var push=f*f*110;sx+=ddx/dist*push;sy+=ddy/dist*push}
      if(sx<-80||sx>W+80||sy<-80||sy>H+80)continue;
      var tt=Math.max(0,Math.min(1,(ZL-dz)/(ZL-8))),bloom=tt*tt*(3-2*tt);
      var isLeaf=i>=NF;
      var px=S[i]*k*(.12+.88*bloom)*(isLeaf?1.9:2.8)*(1-.55*disp)*(1+glow*.7);
      if(px<1.4)continue;if(px>170)px=170;
      var al=Math.min(1,dz/3)*Math.max(0,Math.min(1,(ZL-dz)/8))*(.28+.72*tt)*(isLeaf?.5:1)*(.8+.2*Math.sin(t*1.3+P[i]*40))*(1+glow*.9);
      if(al<.02)continue;
      ctx.globalAlpha=al>1?1:al;
      ctx.drawImage(isLeaf?leaf:spr[K[i]],sx-px/2,sy-px/2,px,px);
    }
    ctx.globalAlpha=.3;ctx.fillStyle="#f5efe2";
    for(var q=0;q<ND;q++){
      dy[q]-=dv[q]*dt*(.4+Math.abs(vel)*.15);dx[q]+=Math.sin(t*.5+q)*.15;
      if(dy[q]<-4){dy[q]=H+4;dx[q]=Math.random()*W}
      ctx.fillRect(dx[q],dy[q],dr[q],dr[q]);
    }
    ctx.globalAlpha=1;ctx.globalCompositeOperation="source-over";
    var mxr=Math.max(W,H),vg=ctx.createRadialGradient(cx,H/2,mxr*(.5-.2*speedN),cx,H/2,mxr*.82);
    vg.addColorStop(0,"rgba(0,0,0,0)");vg.addColorStop(1,"rgba(0,0,0,.88)");
    ctx.fillStyle=vg;ctx.fillRect(0,0,W,H);
    if(!shown){
      shown=true;
      setTimeout(function(){$("#loader").classList.add("gone");setTimeout(function(){$("#ui").classList.add("on")},500)},400);
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();

/* ---------- data ---------- */
var RAW="English|English;Spanish|Español;French|Français;German|Deutsch;Portuguese|Português;Italian|Italiano;Dutch|Nederlands;Russian|Русский;Ukrainian|Українська;Polish|Polski;Czech|Čeština;Slovak|Slovenčina;Hungarian|Magyar;Romanian|Română;Bulgarian|Български;Serbian|Српски;Croatian|Hrvatski;Bosnian|Bosanski;Slovenian|Slovenščina;Macedonian|Македонски;Albanian|Shqip;Greek|Ελληνικά;Turkish|Türkçe;Hebrew|עברית;Arabic|العربية;Persian|فارسی;Pashto|پښتو;Kurdish (Kurmanji)|Kurdî;Kurdish (Sorani)|کوردی;Urdu|اردو;Hindi|हिन्दी;Bengali|বাংলা;Punjabi|ਪੰਜਾਬੀ;Gujarati|ગુજરાતી;Marathi|मराठी;Tamil|தமிழ்;Telugu|తెలుగు;Kannada|ಕನ್ನಡ;Malayalam|മലയാളം;Odia|ଓଡ଼ିଆ;Assamese|অসমীয়া;Sindhi|سنڌي;Nepali|नेपाली;Sinhala|සිංහල;Konkani|कोंकणी;Maithili|मैथिली;Bhojpuri|भोजपुरी;Kashmiri|कॉशुर;Dogri|डोगरी;Santali|ᱥᱟᱱᱛᱟᱲᱤ;Manipuri (Meitei)|মৈতৈলোন্;Bodo|बड़ो;Mizo|Mizo ṭawng;Tulu|ತುಳು;Sanskrit|संस्कृतम्;Thai|ไทย;Lao|ລາວ;Khmer|ខ្មែរ;Burmese|မြန်မာ;Vietnamese|Tiếng Việt;Indonesian|Bahasa Indonesia;Malay|Bahasa Melayu;Filipino (Tagalog)|Filipino;Cebuano|Cebuano;Javanese|Basa Jawa;Sundanese|Basa Sunda;Chinese (Simplified)|简体中文;Chinese (Traditional)|繁體中文;Cantonese|粵語;Japanese|日本語;Korean|한국어;Mongolian|Монгол;Tibetan|བོད་སྐད།;Uyghur|ئۇيغۇرچە;Kazakh|Қазақша;Uzbek|Oʻzbekcha;Kyrgyz|Кыргызча;Tajik|Тоҷикӣ;Turkmen|Türkmençe;Azerbaijani|Azərbaycanca;Armenian|Հայերեն;Georgian|ქართული;Swahili|Kiswahili;Amharic|አማርኛ;Tigrinya|ትግርኛ;Oromo|Afaan Oromoo;Somali|Soomaali;Hausa|Hausa;Yoruba|Yorùbá;Igbo|Igbo;Zulu|isiZulu;Xhosa|isiXhosa;Afrikaans|Afrikaans;Shona|chiShona;Sesotho|Sesotho;Setswana|Setswana;Chichewa|Chichewa;Kinyarwanda|Ikinyarwanda;Kirundi|Ikirundi;Luganda|Luganda;Wolof|Wolof;Fula|Fulfulde;Malagasy|Malagasy;Twi (Akan)|Twi;Lingala|Lingála;Berber (Tamazight)|ⵜⴰⵎⴰⵣⵉⵖⵜ;Maltese|Malti;Irish|Gaeilge;Scottish Gaelic|Gàidhlig;Welsh|Cymraeg;Breton|Brezhoneg;Basque|Euskara;Catalan|Català;Galician|Galego;Occitan|Occitan;Corsican|Corsu;Sardinian|Sardu;Luxembourgish|Lëtzebuergesch;Frisian|Frysk;Icelandic|Íslenska;Faroese|Føroyskt;Norwegian|Norsk;Danish|Dansk;Swedish|Svenska;Finnish|Suomi;Estonian|Eesti;Latvian|Latviešu;Lithuanian|Lietuvių;Belarusian|Беларуская;Yiddish|ייִדיש;Esperanto|Esperanto;Latin|Latina;Haitian Creole|Kreyòl ayisyen;Quechua|Runasimi;Guarani|Avañeʼẽ;Aymara|Aymar aru;Nahuatl|Nāhuatl;Maya (Yucatec)|Maayat'aan;Mapudungun|Mapudungun;Navajo|Diné bizaad;Cherokee|ᏣᎳᎩ;Inuktitut|ᐃᓄᒃᑎᑐᑦ;Hawaiian|ʻŌlelo Hawaiʻi;Maori|Te Reo Māori;Samoan|Gagana Samoa;Tongan|Lea faka-Tonga;Fijian|Vosa Vakaviti;Tahitian|Reo Tahiti;Tok Pisin|Tok Pisin;Dhivehi|ދިވެހި;Dzongkha|རྫོང་ཁ;Tatar|Татарча;Bashkir|Башҡортса;Chechen|Нохчийн;Ossetian|Ирон;Abkhaz|Аҧсуа;Chuvash|Чӑвашла;Sakha (Yakut)|Саха тыла;Romani|Romani;Hmong|Hmoob;Karen|ကညီ;Shan|ၵႂၢမ်းတႆး;Tetum|Tetun;Balochi|بلوچی;Khasi|Khasi;English (British)|English (UK);Portuguese (Brazil)|Português (Brasil);Spanish (Latin America)|Español (Latinoamérica);French (Canada)|Français (Canada);Norwegian Nynorsk|Nynorsk;Norwegian Bokmål|Bokmål;Serbian (Latin)|Srpski;Hinglish|Hinglish;Acehnese|Acèh;Adyghe|Адыгабзэ;Afar|Qafar af;Fante|Fante;Alsatian|Elsässisch;Angami|Tenyidie;Aragonese|Aragonés;Arpitan|Arpetan;Asturian|Asturianu;Avar|Магӏарул мацӏ;Awadhi|अवधी;Bambara|Bamanankan;Banjar|Banjar;Batak (Toba)|Batak Toba;Bavarian|Boarisch;Bemba|Chibemba;Betawi|Betawi;Bikol|Bikol;Bislama|Bislama;Buginese|Basa Ugi;Chamorro|Chamoru;Chhattisgarhi|छत्तीसगढ़ी;Chin (Zomi)|Zomi;Chuukese|Chuuk;Comorian|Shikomori;Cook Islands Maori|Māori Kūki ʻĀirani;Crimean Tatar|Qırımtatarca;Dari|دری;Dinka|Thuɔŋjäŋ;Dyula|Julakan;Edo|Ẹ̀dó;Emilian|Emigliân;Ewe|Eʋegbe;Fon|Fɔngbè;Friulian|Furlan;Ga|Gã;Gagauz|Gagauz;Garo|A·chik;Gilaki|گیلکی;Gondi|गोंडी;Greenlandic|Kalaallisut;Haryanvi|हरियाणवी;Hiligaynon|Ilonggo;Hmar|Hmar;Ho|हो;Hunsrik|Hunsrik;Iban|Iban;Ilocano|Ilokano;Kabyle|Taqbaylit;Kachin (Jingpo)|Jinghpaw;Kalenjin|Kalenjin;Kamba|Kikamba;Kanuri|Kanuri;Kapampangan|Kapampángan;Karakalpak|Qaraqalpaqsha;Kikuyu|Gĩkũyũ;Kimbundu|Kimbundu;Kituba|Kituba;Komi|Коми кыв;Kongo|Kikongo;Krio|Krio;Kumyk|Къумукъ;Ladino|Judeo-Español;Lombard|Lumbaart;Low German|Plattdüütsch;Lozi|Silozi;Luo|Dholuo;Madurese|Basa Madhura;Magahi|मगही;Makassarese|Basa Mangkasara;Makonde|Chimakonde;Marwari|मारवाड़ी;Mauritian Creole|Kreol morisien;Minangkabau|Baso Minangkabau;Moldovan|Moldovenească;Mossi (Mooré)|Mòoré;Ndebele (Northern)|isiNdebele;Ndebele (Southern)|isiNdebele;Newari (Nepal Bhasa)|नेपाल भाषा;Northern Sotho (Sepedi)|Sepedi;Nuer|Thok Naath;Pangasinan|Pangasinan;Papiamento|Papiamentu;Nigerian Pidgin|Naijá;Piedmontese|Piemontèis;Pohnpeian|Pohnpei;Rajasthani|राजस्थानी;Rohingya|Ruáingga;Romansh|Rumantsch;Saraiki|سرائیکی;Seychellois Creole|Kreol seselwa;Sicilian|Sicilianu;Silesian|Ślůnsko godka;Upper Sorbian|Hornjoserbšćina;Lower Sorbian|Dolnoserbšćina;Swati|siSwati;Tsonga|Xitsonga;Tumbuka|Chitumbuka;Tuvan|Тыва дыл;Udmurt|Удмурт кыл;Venda|Tshivenda;Venetian|Vèneto;Waray|Winaray;Wu Chinese|吴语;Hokkien (Min Nan)|閩南語;Hakka|客家話;Gan Chinese|贛語;Xiang Chinese|湘语;Zaza|Zazaki;Zhuang|Vahcuengh;Aromanian|Armãneashti;Cape Verdean Creole|Kriolu;Cornish|Kernewek;Hindko|ہندکو;Hiri Motu|Hiri Motu;Kalmyk|Хальмг;Kaqchikel|Kaqchikel;K'iche'|K'iche';Kpelle|Kpɛlɛwoo;Lak|Лакку маз;Lezgian|Лезги чӀал;Ligurian|Ligure;Mari|Марий йылме;Miskito|Miskitu;Mixtec|Tu'un savi;Mohawk|Kanienʼkéha;Moksha|Мокшень кяль;Erzya|Эрзянь кель;Nogai|Ногай тили;Northern Sami|Davvisámegiella;N'Ko|ߒߞߏ;Ojibwe|Anishinaabemowin;Cree|Nēhiyawēwin;Rotuman|Fäeag Rotuma;Sango|Sängö;Scots|Scots;Sena|Cisena;Tuvaluan|Te Ggana Tuuvalu;Võro|Võro kiil;Yapese|Waqab;Zapotec|Dizhsa;Sranan Tongo|Sranantongo;Tigre|ትግረ;Karachay-Balkar|Къарачай-Малкъар;Khakas|Тадар тілі;Altai|Алтай тил;Jin Chinese|晋语;Tausug|Bahasa Sūg;Maranao|Mëranaw;Chavacano|Chavacano;Cham|Cham;Mon|ဘာသာ မန်;Lisu|Lisu;Kayah|Kayah li;Tshiluba|Tshiluba;Sukuma|Kisukuma;Nyankole|Runyankore;Tamasheq|Tamāšeq;Songhai|Soŋay;Tiv|Tiv;Efik|Efik;Ibibio|Ibibio;Ijaw|Ịjọ;Urhobo|Urhobo;Nupe|Nupe;Mende|Mɛnde;Temne|KiTemne;Susu|Sosoxui;Jola|Joola;Serer|Serer;Soninke|Soninkanxanne;Lunda|Chilunda;Luvale|Chiluvale;Herero|Otjiherero;Oshiwambo|Oshiwambo;Maasai|Maa;Turkana|Ng'aturkana;Luhya|Luhya;Gusii|Ekegusii;Acholi|Lëblaŋo;Lango|Leb Lango;Beja|Bedawiyet;Kichwa|Kichwa;Wayuu|Wayuunaiki;Tzotzil|Bats'i k'op;Tzeltal|Bats'il k'op;Mam|Mam;Q'eqchi'|Q'eqchi';Otomi|Hñähñu;Purépecha|P'urhépecha;Totonac|Tutunakú;Mazatec|Enna;Garifuna|Garífuna;Mi'kmaq|Mi'kmawi'simk;Blackfoot|Siksiká;Dakota|Dakȟótiyapi;Lakota|Lakȟótiyapi;Choctaw|Chahta anumpa;Muscogee (Creek)|Mvskoke;Hopi|Hopílavayi;Zuni|Shiwi'ma;Yupik|Yugtun;Aleut|Unangam Tunuu;Gwich'in|Dinjii Zhuʼ Ginjik;Marshallese|Kajin M̧ajeļ;Gilbertese|Taetae ni Kiribati;Nauruan|Dorerin Naoero;Palauan|A tekoi er a Belau;Niuean|Vagahau Niuē;Tokelauan|Gagana Tokelau;Wallisian|Fakaʻuvea;Futunan|Fakafutuna;Pijin (Solomon Islands)|Pijin;Garhwali|गढ़वाली;Kumaoni|कुमाऊँनी;Pahari (Himachali)|पहाड़ी;Bundeli|बुंदेली;Malvi|मालवी;Nimadi|निमाड़ी;Kodava|ಕೊಡವ;Badaga|ಬಡಗ;Lambadi|लम्बाड़ी;Kurukh|कुड़ुख;Mundari|मुण्डारी;Khortha|खोरठा;Angika|अंगिका;Bajjika|बज्जिका;Sadri|सादरी;Kokborok|Kokborok;Nagamese|Nagamese;Karbi|Karbi;Sherpa|ཤར་པ།;Tamang|तामाङ;Limbu|ᤕᤠᤰᤌᤢᤱ ᤐᤠᤴ;Magar|मगर;Tharu|थारू;Sikkimese|སིག་སྐད།;Ladakhi|ལདྭགས་སྐད།;Balti|بلتی;Burushaski|بروشسکی;Shina|شینا;Khowar|کھووار;Brahui|براہوئی;Hazaragi|هزارگی;Aramaic (Syriac)|ܣܘܪܝܝܐ;Assyrian Neo-Aramaic|ܣܘܪܝܬ;Luri|لری;Mazanderani|مازندرانی;Talysh|Tolışi;Gorani|گۆرانی;Laz|ლაზური;Mingrelian|მარგალური;Walloon|Walon;Picard|Picard;Norman|Normaund;Jèrriais|Jèrriais;Manx|Gaelg;Kashubian|Kaszëbsczi;Rusyn|Русиньскый;Karelian|Karjala;Veps|Vepsän kel;Lule Sami|Julevsámegiella;Southern Sami|Åarjelsaemien gïele;Meänkieli|Meänkieli;Kven|Kvensk;Elfdalian|Övdalsk;Limburgish|Limburgs;Zeelandic|Zeêuws;West Flemish|West-Vlams;Pennsylvania Dutch|Pennsilfaanisch Deitsch;Ladin|Ladin;Sassarese|Sassaresu;Neapolitan|Napulitano;Romagnol|Rumagnòl;Pontic Greek|Ποντιακά;Tsakonian|Τσακώνικα;Cypriot Greek|Κυπριακά;Samogitian|Žemaitiu rokunda;Latgalian|Latgalīšu;Old Church Slavonic|Словѣньскъ;Ancient Greek|Ἑλληνική;Coptic|Ⲙⲉⲧⲣⲉⲙ̀ⲛⲭⲏⲙⲓ;Interlingua|Interlingua;Ido|Ido;Volapük|Volapük;Toki Pona|toki pona;Lojban|la .lojban.;Klingon|tlhIngan Hol;Pali|पालि;Old Norse|Norrœnt mál;Old English|Ænglisc";
var LANGS=(function(){var seen={},out=[];RAW.split(";").forEach(function(s){var p=s.split("|"),k=p[0].toLowerCase();if(!p[0]||seen[k])return;seen[k]=1;out.push({n:p[0],nat:p[1]||p[0]})});var en=out.filter(function(l){return l.n==="English"}),rest=out.filter(function(l){return l.n!=="English"}).sort(function(a,b){return a.n.localeCompare(b.n)});return en.concat(rest)})();
var SIGNS=[["auto","Detect automatically"],["American Sign Language (ASL)","American Sign Language (ASL)"],["British Sign Language (BSL)","British Sign Language (BSL)"],["Indian Sign Language (ISL)","Indian Sign Language (ISL)"],["Australian Sign Language (Auslan)","Australian Sign Language (Auslan)"],["New Zealand Sign Language","New Zealand Sign Language"],["Irish Sign Language","Irish Sign Language"],["French Sign Language (LSF)","French Sign Language (LSF)"],["German Sign Language (DGS)","German Sign Language (DGS)"],["Italian Sign Language (LIS)","Italian Sign Language (LIS)"],["Spanish Sign Language (LSE)","Spanish Sign Language (LSE)"],["Catalan Sign Language (LSC)","Catalan Sign Language (LSC)"],["Brazilian Sign Language (Libras)","Brazilian Sign Language (Libras)"],["Mexican Sign Language (LSM)","Mexican Sign Language (LSM)"],["Argentine Sign Language (LSA)","Argentine Sign Language (LSA)"],["Chilean Sign Language","Chilean Sign Language"],["Colombian Sign Language","Colombian Sign Language"],["Chinese Sign Language (CSL)","Chinese Sign Language (CSL)"],["Hong Kong Sign Language","Hong Kong Sign Language"],["Taiwanese Sign Language","Taiwanese Sign Language"],["Japanese Sign Language (JSL)","Japanese Sign Language (JSL)"],["Korean Sign Language (KSL)","Korean Sign Language (KSL)"],["Thai Sign Language","Thai Sign Language"],["Vietnamese Sign Language","Vietnamese Sign Language"],["Indonesian Sign Language (BISINDO)","Indonesian Sign Language (BISINDO)"],["Malaysian Sign Language (BIM)","Malaysian Sign Language (BIM)"],["Filipino Sign Language","Filipino Sign Language"],["Pakistan Sign Language","Pakistan Sign Language"],["Bangladeshi Sign Language","Bangladeshi Sign Language"],["Nepali Sign Language","Nepali Sign Language"],["Sri Lankan Sign Language","Sri Lankan Sign Language"],["Russian Sign Language (RSL)","Russian Sign Language (RSL)"],["Ukrainian Sign Language","Ukrainian Sign Language"],["Polish Sign Language (PJM)","Polish Sign Language (PJM)"],["Czech Sign Language","Czech Sign Language"],["Swedish Sign Language (STS)","Swedish Sign Language (STS)"],["Norwegian Sign Language","Norwegian Sign Language"],["Danish Sign Language","Danish Sign Language"],["Dutch Sign Language (NGT)","Dutch Sign Language (NGT)"],["Flemish Sign Language (VGT)","Flemish Sign Language (VGT)"],["Swiss German Sign Language (DSGS)","Swiss German Sign Language (DSGS)"],["Turkish Sign Language (TİD)","Turkish Sign Language (TİD)"],["Israeli Sign Language","Israeli Sign Language"],["Arab sign languages","Arab sign languages"],["Ethiopian Sign Language","Ethiopian Sign Language"],["Kenyan Sign Language","Kenyan Sign Language"],["South African Sign Language","South African Sign Language"],["Nigerian Sign Language","Nigerian Sign Language"],["International Sign","International Sign"],["Fingerspelling only","Fingerspelling only (manual alphabet)"],["another sign language","Another sign language"]];
var signSel=$("#signLang");
SIGNS.forEach(function(s){var o=document.createElement("option");o.value=s[0];o.textContent=s[1];signSel.appendChild(o)});

/* ---------- sheet open / close ---------- */
var sheet=$("#sheet"),panel=$("#panel"),ui=$("#ui"),lastFocus=null;
function openSheet(focusSel){
  lastFocus=document.activeElement;
  env.panel=true;syncAudio();
  sheet.classList.add("open");sheet.setAttribute("aria-hidden","false");
  ui.classList.add("away");ui.inert=true;
  setTimeout(function(){var el=focusSel?$(focusSel):panel;(el||panel).focus({preventScroll:true})},60);
  checkAvailability();
}
function closeSheet(){
  stopCam();
  stopSpeech();
  sheet.classList.remove("open");sheet.setAttribute("aria-hidden","true");
  env.panel=false;syncAudio();
  ui.classList.remove("away");ui.inert=false;
  if(lastFocus&&lastFocus.focus)lastFocus.focus({preventScroll:true});
}
$("#go").addEventListener("click",function(){openSheet("#inRec")});
$("#go").addEventListener("pointerenter",function(){env.hover=true;syncAudio()});
$("#go").addEventListener("pointerleave",function(){env.hover=false;syncAudio()});
$("#navStart").addEventListener("click",function(){openSheet("#inRec")});
$("#navTranslate").addEventListener("click",function(){openSheet("#inRec")});
$("#navLang").addEventListener("click",function(){openSheet("#target")});
$("#navAbout").addEventListener("click",function(){$("#acc").open=true;openSheet("#acc summary");$("#acc").scrollIntoView({block:"center"})});
$("#close").addEventListener("click",closeSheet);
sheet.addEventListener("pointerdown",function(e){if(e.target===sheet)closeSheet()});
document.addEventListener("keydown",function(e){
  if(e.key==="Escape"){
    if(!$("#screen").hidden){closeScreen();return}
    if(!langList.hidden){hideList();return}
    if(sheet.classList.contains("open"))closeSheet();
  }
  if(e.key==="Tab"&&sheet.classList.contains("open")&&$("#screen").hidden){
    var f=[].filter.call(panel.querySelectorAll("button,select,input,summary,video"),function(el){return !el.disabled&&!el.hidden&&el.offsetParent!==null&&!el.classList.contains("vh")||el.classList.contains("vh")});
    f=f.filter(function(el){return !el.hidden&&!el.disabled});
    if(!f.length)return;
    var first=f[0],lastEl=f[f.length-1];
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();lastEl.focus()}
    else if(!e.shiftKey&&document.activeElement===lastEl){e.preventDefault();first.focus()}
  }
});

/* ---------- translation service (talks to the server) ---------- */
function makeSample(){
  function blobToB64(b){return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(",")[1]||"")};r.onerror=rej;r.readAsDataURL(b)})}
  return {
    limits:function(){return Promise.resolve({images:{maxCount:8}})},
    json:async function(input,opts){
      opts=opts||{};
      var imgs=[],list=opts.images||[];
      for(var i=0;i<list.length;i++)imgs.push(await blobToB64(list[i]));
      var resp;
      try{
        resp=await fetch("/api/translate",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt:input,images:imgs,tier:opts.modelTier==="quick"?"quick":"accurate"}),signal:opts.signal});
      }catch(e){
        if(e&&e.name==="AbortError")throw{code:"cancelled",message:"cancelled"};
        throw{code:"upstream_error",message:"network"};
      }
      var data=null;try{data=await resp.json()}catch(e){}
      if(!resp.ok||!data||data.error)throw{code:(data&&data.error)||"upstream_error",message:(data&&data.message)||"failed"};
      return data.result;
    }
  };
}

/* ---------- translation availability ---------- */
var sample=null,imgLimits=null,availChecked=false;
var statusEl=$("#status");
function setStatus(msg,kind,busy){
  statusEl.className="status"+(kind==="err"?" err":"");
  statusEl.textContent="";
  if(busy){var d=document.createElement("span");d.className="dot";statusEl.appendChild(d)}
  var s=document.createElement("span");s.textContent=msg||"";statusEl.appendChild(s);
}
var samplePromise=Promise.resolve(makeSample());
samplePromise.then(function(s){
  sample=s;
  if(s&&s.limits){return s.limits().then(function(l){imgLimits=l&&l.images||null}).catch(function(){imgLimits=null})}
}).catch(function(){sample=null}).then(function(){availChecked=true;if(sheet.classList.contains("open"))checkAvailability()});
function checkAvailability(){
  if(!availChecked)return;
  if(!sample){setStatus("Translation is not available right now.","err");return}
  if(!imgLimits){setStatus("This view cannot send images, so signing cannot be read here.","err")}
}

/* ---------- language combobox ---------- */
var filtering=false,tIn=$("#target"),langList=$("#langList"),chosen={n:"English",nat:"English"},activeIdx=-1,shownItems=[];
function renderList(){
  var q=filtering?tIn.value.trim().toLowerCase():"";
  shownItems=LANGS.filter(function(l){return !q||l.n.toLowerCase().indexOf(q)>-1||l.nat.toLowerCase().indexOf(q)>-1});
  langList.textContent="";
  shownItems.forEach(function(l,i){
    var li=document.createElement("li");li.setAttribute("role","option");li.id="lg"+i;
    var a=document.createElement("b");a.style.fontWeight="500";a.textContent=l.n;
    var b=document.createElement("span");b.textContent=l.nat;
    li.appendChild(a);li.appendChild(b);
    li.addEventListener("pointerdown",function(e){e.preventDefault();pick(l)});
    langList.appendChild(li);
  });
  var typed=tIn.value.trim();
  if(filtering&&typed&&!shownItems.some(function(l){return l.n.toLowerCase()===typed.toLowerCase()})){
    var any=document.createElement("li");any.className="any";any.setAttribute("role","option");any.id="lgany";
    any.textContent="Use “"+typed+"” anyway";
    any.addEventListener("pointerdown",function(e){e.preventDefault();chosen={n:typed,nat:""};hideList()});
    langList.appendChild(any);
  }
  activeIdx=-1;
}
function showList(){renderList();langList.hidden=false;tIn.setAttribute("aria-expanded","true")}
function hideList(){langList.hidden=true;tIn.setAttribute("aria-expanded","false");tIn.removeAttribute("aria-activedescendant")}
function pick(l){chosen=l;tIn.value=l.n;filtering=false;hideList()}
function setActive(i){
  var items=langList.children;if(!items.length)return;
  activeIdx=(i+items.length)%items.length;
  for(var k=0;k<items.length;k++)items[k].setAttribute("aria-selected",k===activeIdx?"true":"false");
  items[activeIdx].scrollIntoView({block:"nearest"});
  tIn.setAttribute("aria-activedescendant",items[activeIdx].id);
}
tIn.addEventListener("focus",function(){filtering=false;tIn.select();showList()});
tIn.addEventListener("click",function(){if(langList.hidden){filtering=false;showList()}});
tIn.addEventListener("input",function(){filtering=true;chosen=null;showList()});
tIn.addEventListener("keydown",function(e){
  if(e.key==="ArrowDown"){e.preventDefault();if(langList.hidden)showList();setActive(activeIdx+1)}
  else if(e.key==="ArrowUp"){e.preventDefault();setActive(activeIdx-1)}
  else if(e.key==="Enter"){
    if(!langList.hidden&&activeIdx>-1){e.preventDefault();var it=langList.children[activeIdx];if(it.className==="any"){chosen={n:tIn.value.trim(),nat:""};hideList()}else pick(shownItems[activeIdx])}
    else if(!langList.hidden){hideList()}
  }
});
tIn.addEventListener("blur",function(){
  setTimeout(function(){
    var v=tIn.value.trim();
    if(!chosen||chosen.n!==v){
      var m=LANGS.filter(function(l){return l.n.toLowerCase()===v.toLowerCase()})[0];
      chosen=m||(v?{n:v,nat:""}:null);if(m)tIn.value=m.n;
    }
    hideList();
  },120);
});
function targetLabel(){
  var v=tIn.value.trim();if(!v)return"";
  var m=LANGS.filter(function(l){return l.n.toLowerCase()===v.toLowerCase()})[0];
  return m&&m.nat&&m.nat!==m.n?m.n+" ("+m.nat+")":v;
}

/* ---------- clip loading ---------- */
var clip=null,clipSeq=0,vid=$("#vid"),emptyEl=$("#empty"),framesEl=$("#frames"),objUrls=[];
function freeUrls(){objUrls.forEach(function(u){URL.revokeObjectURL(u)});objUrls=[]}
function maxFrames(){return Math.max(1,Math.min(imgLimits&&imgLimits.maxCount||8,10))}
function toBlob(c,q){return new Promise(function(res){c.toBlob(res,"image/jpeg",q)})}
function fit(w,h,m){var s=Math.min(1,m/Math.max(w,h));return[Math.round(w*s),Math.round(h*s)]}
function seek(v,t){
  return new Promise(function(res){
    var done=false;function fin(){if(!done){done=true;v.removeEventListener("seeked",fin);res()}}
    v.addEventListener("seeked",fin);v.currentTime=t;setTimeout(fin,2500);
  });
}
async function extractFrames(url,n){
  var v=document.createElement("video");v.muted=true;v.playsInline=true;v.preload="auto";v.src=url;
  await new Promise(function(res,rej){v.onloadedmetadata=res;v.onerror=function(){rej(new Error("video"))};setTimeout(function(){rej(new Error("video"))},15000)});
  var dur=v.duration;
  if(!isFinite(dur)){v.currentTime=1e7;await new Promise(function(r){v.ontimeupdate=r;setTimeout(r,1500)});dur=v.duration;v.currentTime=0}
  if(!isFinite(dur)||dur<=0)dur=1;
  var count=Math.max(1,Math.min(n,Math.ceil(dur*3))),out=[];
  var c=document.createElement("canvas"),g=c.getContext("2d");
  for(var i=0;i<count;i++){
    await seek(v,dur*(i+.5)/count);
    var sz=fit(v.videoWidth||640,v.videoHeight||360,896);c.width=sz[0];c.height=sz[1];
    g.drawImage(v,0,0,sz[0],sz[1]);
    var b=await toBlob(c,.82);if(b)out.push(b);
  }
  return{blobs:out,duration:dur};
}
async function photoToJpeg(file){
  var bmp=await createImageBitmap(file);
  var sz=fit(bmp.width,bmp.height,1024),c=document.createElement("canvas");c.width=sz[0];c.height=sz[1];
  c.getContext("2d").drawImage(bmp,0,0,sz[0],sz[1]);if(bmp.close)bmp.close();
  return toBlob(c,.85);
}
function showThumbs(blobs){
  framesEl.textContent="";
  blobs.forEach(function(b,i){
    var u=URL.createObjectURL(b);objUrls.push(u);
    var im=document.createElement("img");im.src=u;im.alt="Frame "+(i+1)+" of "+blobs.length;framesEl.appendChild(im);
  });
}
async function loadClip(kind,files){
  if(!files||!files.length)return;
  var id=++clipSeq;
  stopCam();stopSpeech();freeUrls();clip=null;clearResult();
  framesEl.textContent="";
  setStatus("Preparing frames…","",true);
  try{
    if(kind==="video"){
      var f=files[0],url=URL.createObjectURL(f);objUrls.push(url);
      vid.src=url;vid.hidden=false;emptyEl.hidden=true;
      var r=await extractFrames(url,maxFrames());
      if(id!==clipSeq)return;
      if(!r.blobs.length)throw new Error("none");
      clip={id:id,frames:r.blobs,duration:r.duration,kind:"video"};
    }else{
      var arr=[].slice.call(files,0,maxFrames()),blobs=[];
      for(var i=0;i<arr.length;i++){var b=await photoToJpeg(arr[i]);if(b)blobs.push(b)}
      if(id!==clipSeq)return;
      if(!blobs.length)throw new Error("none");
      vid.removeAttribute("src");vid.load();vid.hidden=true;emptyEl.hidden=false;
      $("#empty p").textContent=blobs.length+" photo"+(blobs.length===1?"":"s")+" ready, read in the order you chose them.";
      clip={id:id,frames:blobs,duration:0,kind:"photos"};
    }
    showThumbs(clip.frames);
    var long=clip.duration>12;
    setStatus(clip.frames.length+" frame"+(clip.frames.length===1?"":"s")+" ready."+(long?" This clip is long, so frames are spread thinly. Shorter clips read better.":""));
  }catch(e){
    if(id!==clipSeq)return;
    clip=null;
    setStatus(kind==="video"?"This video could not be read here. Try an MP4 or a shorter clip.":"A photo could not be read. Try JPG or PNG files.","err");
  }
}
$("#inRec").addEventListener("change",function(e){loadClip("video",e.target.files);e.target.value=""});
$("#inVid").addEventListener("change",function(e){loadClip("video",e.target.files);e.target.value=""});
$("#inImg").addEventListener("change",function(e){loadClip("photos",e.target.files);e.target.value=""});

/* ---------- translate ---------- */
var runBtn=$("#run"),stopBtn=$("#stop"),againBtn=$("#again"),ctl=null,timer=null,last=null,lastCode="",lastText="";
var COPY={
  not_granted:"This server refused the request. Check its access settings.",
  rate_limited:"Too many requests, or your usage limit is reached. Try again in a while.",
  session_expired:"Please reload the page, then retry.",
  image_rejected:"The translation service did not accept these frames. Try fewer or smaller photos, or a shorter clip.",
  refused:"This clip could not be interpreted. Try a different one.",
  invalid_json:"The answer came back in a form this page could not use. Press Translate again.",
  empty_completion:"Nothing came back for this clip. Try a clearer or shorter one.",
  images_unavailable:"This view cannot send images.",
  sampling_disabled:"The translation service refused the request. Check the server settings.",
  upstream_error:"Something went wrong. Try again.",
  prompt_too_large:"The request was too large. Try fewer photos."
};
function setBusy(b,msg){
  runBtn.disabled=b;stopBtn.hidden=!b;againBtn.hidden=b||!last;
  if(timer){clearInterval(timer);timer=null}
  if(b){
    var s0=Date.now();setStatus(msg+" 0s","",true);
    timer=setInterval(function(){setStatus(msg+" "+Math.round((Date.now()-s0)/1000)+"s","",true)},1000);
  }
}
function clearResult(){
  last=null;$("#out").hidden=true;$("#example").hidden=false;$("#sub").hidden=true;againBtn.hidden=true;
}
function buildReadPrompt(n,dur,sl,target){
  return [
    "You are a careful sign language interpreter helping a deaf or hard-of-hearing person and a hearing person understand each other.",
    "",
    "The "+n+" attached images are frames from one signing "+(dur?"clip, sampled evenly across about "+dur.toFixed(1)+" seconds":"sequence")+", in time order. Sign language: "+(sl==="auto"?"not stated, so identify the most likely sign language from handshapes, movement, location and facial grammar.":sl+".")+" Target language for the translation: "+target+".",
    "",
    "Do this:",
    "1. Decide whether a person is signing. If not, set signing_detected to false and explain briefly in notes.",
    "2. Read the signs across the frames as one sequence, using handshape, location, movement, facial expression and mouth shapes, including any fingerspelling.",
    "3. Put what was signed into natural English in signed_meaning. Mark any word you are unsure of with [?]. Do not invent content the frames do not support. If only part is readable, give only that part and say so in notes.",
    "4. Translate that meaning into the target language as natural, fluent text in translation, using the language's normal script. If that script is not Latin, give a Latin-letter romanization, otherwise use an empty string.",
    "5. language_code is the BCP-47 code for the target language.",
    "6. glosses is a short array of uppercase gloss words in signing order.",
    "7. confidence is high, medium or low. Be honest: use low when frames are blurry, hands leave the frame, or the signing is fast.",
    "",
    "Reply with only one JSON object and no other text:",
    '{"signing_detected":true,"sign_language":"","glosses":[],"signed_meaning":"","translation":"","romanization":"","language_code":"","confidence":"medium","notes":""}'
  ].join("\n");
}
function errCopy(e){return COPY[e&&e.code]||COPY.upstream_error}
async function runTranslate(forceRead){
  if(!sample){checkAvailability();setStatus("Translation needs this page available in this view.","err");return}
  if(!clip){setStatus("Add a clip or photos first.","err");return}
  var label=targetLabel();
  if(!label){setStatus("Choose a language to translate into.","err");tIn.focus();return}
  var textOnly=!forceRead&&last&&last.clipId===clip.id&&last.sign===signSel.value&&last.meaning&&last.label!==label;
  ctl=new AbortController();
  try{
    if(textOnly){
      setBusy(true,"Translating");
      var r2=await sample.json("Translate this English text into "+label+" as natural, fluent text in that language's normal script. Keep any [?] markers as they are. If that script is not Latin, give a Latin-letter romanization, otherwise use an empty string. language_code is the BCP-47 code for the target language.\n\nText: "+JSON.stringify(last.meaning)+'\n\nReply with only one JSON object: {"translation":"","romanization":"","language_code":""}',{signal:ctl.signal,modelTier:"quick"});
      var m={signing_detected:true,sign_language:last.slName,glosses:last.glosses,signed_meaning:last.meaning,translation:r2&&r2.translation,romanization:r2&&r2.romanization,language_code:r2&&r2.language_code,confidence:last.conf,notes:last.notes};
      render(m,label);
    }else{
      setBusy(true,"Reading the signing");
      var res=await sample.json(buildReadPrompt(clip.frames.length,clip.duration,signSel.value,label),{images:clip.frames,signal:ctl.signal,modelTier:"complex"});
      render(res,label);
    }
    setStatus("");
  }catch(e){
    if(e&&e.code==="cancelled"){setStatus("Stopped.")}
    else setStatus(errCopy(e),"err");
  }finally{
    ctl=null;setBusy(false);
  }
}
function render(r,label){
  if(!r||typeof r!=="object"){setStatus(COPY.invalid_json,"err");return}
  var out=$("#out");$("#example").hidden=true;out.hidden=false;
  var detected=r.signing_detected!==false;
  var tr=typeof r.translation==="string"?r.translation.trim():"";
  var conf=/^(high|medium|low)$/.test(r.confidence)?r.confidence:"low";
  var cp=$("#conf");cp.textContent=detected?conf+" confidence":"no signing found";cp.className="cpill "+(detected?conf:"low");
  $("#sl").textContent=r.sign_language?String(r.sign_language):"";
  var trEl=$("#tr");trEl.textContent=tr||(detected?"Nothing readable in this clip.":"No signing found in this clip.");
  trEl.classList.toggle("mute",!tr);
  var rom=$("#rom"),rm=typeof r.romanization==="string"?r.romanization.trim():"";rom.textContent=rm;rom.hidden=!rm;
  $("#meaning").textContent=r.signed_meaning?String(r.signed_meaning):"";
  var gl=$("#gl");gl.textContent="";
  (Array.isArray(r.glosses)?r.glosses:[]).slice(0,40).forEach(function(g){var s=document.createElement("span");s.textContent=String(g);gl.appendChild(s)});
  var note=$("#note"),nt=r.notes?String(r.notes):"";note.textContent=nt;note.hidden=!nt;
  var has=!!tr;
  $("#speak").hidden=!has;$("#copy").hidden=!has;$("#full").hidden=!has;
  lastCode=typeof r.language_code==="string"?r.language_code:"";lastText=tr;
  var sub=$("#sub");sub.textContent=tr;sub.hidden=!has;
  $("#screenTr").textContent=tr;$("#screenEn").textContent=r.signed_meaning?String(r.signed_meaning):"";
  last={clipId:clip.id,sign:signSel.value,label:label,meaning:r.signed_meaning?String(r.signed_meaning):"",glosses:Array.isArray(r.glosses)?r.glosses:[],conf:conf,notes:nt,slName:r.sign_language||""};
  againBtn.hidden=false;
  out.scrollIntoView({block:"nearest",behavior:reduce?"auto":"smooth"});
}
runBtn.addEventListener("click",function(){runTranslate(false)});
againBtn.addEventListener("click",function(){runTranslate(true)});
stopBtn.addEventListener("click",function(){if(ctl)ctl.abort()});

/* ---------- live camera and live translation ---------- */
var camBtn=$("#camBtn"),liveBtn=$("#liveBtn"),stream=null,liveOn=false,liveCtl=null,capTimer=null,capBusy=false;
var buf=[],diffs=[],prevSig=null,capCount=0,liveLines=[],lastLiveMsg="";
var capC=document.createElement("canvas"),capG=capC.getContext("2d");
var tiny=document.createElement("canvas");tiny.width=tiny.height=24;
var tg=tiny.getContext("2d",{willReadFrequently:true});
var EMPTY_MSG=$("#empty p").textContent;
function sleep(ms){return new Promise(function(r){setTimeout(r,ms)})}
function camErr(e){
  var n=e&&e.name;
  if(n==="NotAllowedError"||n==="SecurityError")return"The camera is blocked. Allow camera access for this site in your browser settings, and open the page from https or localhost. You can also record a clip.";
  if(n==="NotFoundError"||n==="OverconstrainedError")return"No camera was found on this device.";
  if(n==="NotReadableError")return"Another app is using the camera. Close it and try again.";
  return"The camera could not be started.";
}
async function startCam(){
  if(stream)return;
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia){setStatus(camErr({name:"NotAllowedError"}),"err");return}
  setStatus("Starting camera…","",true);
  try{
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:"user",width:{ideal:1280},height:{ideal:720}},audio:false});
  }catch(e){stream=null;setStatus(camErr(e),"err");return}
  clipSeq++;freeUrls();clip=null;clearResult();framesEl.textContent="";
  vid.removeAttribute("src");vid.srcObject=stream;vid.muted=true;vid.controls=false;vid.hidden=false;vid.classList.add("mirror");emptyEl.hidden=true;
  try{await vid.play()}catch(e){}
  camBtn.textContent="Turn camera off";liveBtn.hidden=false;
  buf=[];diffs=[];prevSig=null;capTimer=setInterval(capture,450);
  setStatus("Camera on. Press Start live translation, then sign.");
}
function stopCam(){
  stopLive();
  if(capTimer){clearInterval(capTimer);capTimer=null}
  if(stream){
    stream.getTracks().forEach(function(t){t.stop()});stream=null;
    vid.srcObject=null;vid.classList.remove("mirror");vid.controls=true;vid.hidden=true;emptyEl.hidden=false;$("#empty p").textContent=EMPTY_MSG;
  }
  buf=[];diffs=[];prevSig=null;camBtn.textContent="Live camera";liveBtn.hidden=true;
}
function capture(){
  if(!stream||capBusy||!vid.videoWidth)return;
  capBusy=true;
  var sz=fit(vid.videoWidth,vid.videoHeight,768);capC.width=sz[0];capC.height=sz[1];
  capG.drawImage(vid,0,0,sz[0],sz[1]);
  tg.drawImage(vid,0,0,24,24);
  var d=tg.getImageData(0,0,24,24).data,sig=new Float32Array(576),diff=0;
  for(var i=0;i<576;i++){sig[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;if(prevSig)diff+=Math.abs(sig[i]-prevSig[i])}
  diffs.push(prevSig?diff/576:0);if(diffs.length>8)diffs.shift();prevSig=sig;
  capC.toBlob(function(b){
    if(b){buf.push(b);capCount++;if(buf.length>8)buf.shift()}
    capBusy=false;
  },"image/jpeg",.72);
}
function liveStatus(msg,kind,busy){if(msg===lastLiveMsg&&!kind)return;lastLiveMsg=msg;setStatus(msg,kind,busy)}
function startLive(){
  if(!stream||liveOn)return;
  if(!sample||!imgLimits){checkAvailability();return}
  liveOn=true;liveLines=[];lastLiveMsg="";liveCtl=new AbortController();
  liveBtn.textContent="Stop live translation";runBtn.disabled=true;
  clearResult();
  liveLoop(liveCtl);
}
function stopLive(){
  if(!liveOn)return;
  liveOn=false;if(liveCtl)liveCtl.abort();liveCtl=null;
  liveBtn.textContent="Start live translation";runBtn.disabled=false;
}
function buildLivePrompt(n){
  var sl=signSel.value,target=targetLabel()||"English";
  var shown=liveLines.slice(-3).map(function(l){return l.en}).filter(Boolean).join(" / ");
  return [
    "You are a careful live sign language interpreter.",
    "",
    "The "+n+" attached images are the most recent frames from a live camera, oldest first, about half a second apart. Sign language: "+(sl==="auto"?"not stated, so identify the most likely one.":sl+".")+" Target language: "+target+".",
    "Already shown to the viewer (English): "+(shown||"nothing yet"),
    "",
    "Report only signing that is new since what was already shown. If nobody is signing, the hands are resting, the signing repeats what was already shown, or nothing is readable, set signing_detected to false and leave the other fields empty. Never guess. Mark an unsure word with [?].",
    "signed_meaning is natural English. translation is that meaning in the target language, in its normal script. romanization is a Latin-letter version when that script is not Latin, otherwise an empty string. language_code is the BCP-47 code of the target language. confidence is high, medium or low.",
    "",
    "Reply with only one JSON object and no other text:",
    '{"signing_detected":false,"signed_meaning":"","translation":"","romanization":"","language_code":"","confidence":"medium"}'
  ].join("\n");
}
async function liveLoop(c){
  var sentAt=0,fails=0;
  while(liveOn&&c===liveCtl){
    var recent=diffs.slice(-6),avg=recent.length?recent.reduce(function(a,b){return a+b},0)/recent.length:0;
    if(buf.length<4||capCount-sentAt<4||avg<3.5){
      liveStatus(buf.length<4?"Getting ready…":"Watching. Sign in front of the camera.","",true);
      await sleep(350);continue;
    }
    var frames=buf.slice(-Math.min(8,imgLimits&&imgLimits.maxCount||8));
    sentAt=capCount;
    liveStatus("Reading your signing…","",true);
    try{
      var r=await sample.json(buildLivePrompt(frames.length),{images:frames,signal:c.signal,modelTier:"quick",cache:false});
      if(!liveOn||c!==liveCtl)return;
      fails=0;applyLive(r);
    }catch(e){
      if(e&&e.code==="cancelled")return;
      if(e&&(e.code==="invalid_json"||e.code==="empty_completion"||e.code==="upstream_error")&&++fails<3){continue}
      setStatus(errCopy(e),"err");stopLive();return;
    }
    await sleep(250);
  }
}
function applyLive(r){
  if(!r||typeof r!=="object"||r.signing_detected!==true)return;
  var tr=String(r.translation||"").trim(),en=String(r.signed_meaning||"").trim();
  if(!tr)return;
  var prev=liveLines[liveLines.length-1];
  if(prev&&(prev.tr===tr||(en&&prev.en===en)))return;
  liveLines.push({tr:tr,en:en,rom:String(r.romanization||"").trim()});
  if(liveLines.length>6)liveLines.shift();
  var conf=/^(high|medium|low)$/.test(r.confidence)?r.confidence:"low";
  $("#example").hidden=true;$("#out").hidden=false;
  var cp=$("#conf");cp.textContent=conf+" confidence";cp.className="cpill "+conf;
  $("#sl").textContent="Live";
  var all=liveLines.map(function(l){return l.tr}).join(" ");
  var trEl=$("#tr");trEl.textContent=all;trEl.classList.remove("mute");
  var rm=liveLines.map(function(l){return l.rom}).filter(Boolean).join(" "),rom=$("#rom");rom.textContent=rm;rom.hidden=!rm;
  var en2=liveLines.map(function(l){return l.en}).filter(Boolean).join(" ");
  $("#meaning").textContent=en2;$("#gl").textContent="";$("#note").hidden=true;
  $("#speak").hidden=false;$("#copy").hidden=false;$("#full").hidden=false;
  lastText=all;lastCode=typeof r.language_code==="string"?r.language_code:lastCode;
  var sub=$("#sub");sub.textContent=liveLines.slice(-2).map(function(l){return l.tr}).join(" ");sub.hidden=false;
  $("#screenTr").textContent=liveLines.slice(-3).map(function(l){return l.tr}).join(" ");
  $("#screenEn").textContent=liveLines.slice(-3).map(function(l){return l.en}).filter(Boolean).join(" ");
}
camBtn.addEventListener("click",function(){if(stream){stopCam();setStatus("Camera off.")}else startCam()});
liveBtn.addEventListener("click",function(){
  if(liveOn){stopLive();setStatus("Live translation stopped. The camera is still on.")}else startLive();
});

/* ---------- speak, copy, full screen ---------- */
var speaking=false;
function stopSpeech(){try{if(window.speechSynthesis)speechSynthesis.cancel()}catch(e){}speaking=false;$("#speak").textContent="Speak"}
$("#speak").addEventListener("click",function(){
  if(!window.speechSynthesis||!window.SpeechSynthesisUtterance){setStatus("This browser cannot speak text aloud.","err");return}
  if(speaking){stopSpeech();return}
  try{
    speechSynthesis.cancel();
    var u=new SpeechSynthesisUtterance(lastText);if(lastCode)u.lang=lastCode;
    u.onend=u.onerror=function(){speaking=false;$("#speak").textContent="Speak"};
    var vs=speechSynthesis.getVoices(),pre=(lastCode||"").slice(0,2).toLowerCase();
    if(vs.length&&pre&&!vs.some(function(v){return v.lang.toLowerCase().indexOf(pre)===0}))setStatus("This device has no voice for that language, so it may read the text oddly.","err");
    speaking=true;$("#speak").textContent="Stop speaking";speechSynthesis.speak(u);
  }catch(e){speaking=false}
});
$("#copy").addEventListener("click",function(){
  var done=function(){setStatus("Copied.")};
  var fallback=function(){var r=document.createRange();r.selectNodeContents($("#tr"));var s=getSelection();s.removeAllRanges();s.addRange(r);setStatus("Selected. Press Ctrl+C or Cmd+C to copy.")};
  try{navigator.clipboard.writeText(lastText).then(done,fallback)}catch(e){fallback()}
});
var screenEl=$("#screen");
function openScreen(){screenEl.hidden=false;$("#screenClose").focus()}
function closeScreen(){screenEl.hidden=true;$("#full").focus()}
$("#full").addEventListener("click",openScreen);
$("#screenClose").addEventListener("click",closeScreen);
})();
