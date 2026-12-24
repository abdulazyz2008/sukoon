import base64,json,re,sys,datetime,os
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')); os.makedirs('out',exist_ok=True)
from playwright.sync_api import sync_playwright
import math
C=[[78.4867,17.385],[78.397,17.26],[78.205,17.069],[78.144,16.763],[77.938,16.376],[77.99,16.21],[78.08,15.9],[78.0373,15.8281]]
co=[];
for i in range(len(C)-1):
    for k in range(40): co.append([C[i][j]+(C[i+1][j]-C[i][j])*k/40 for j in (0,1)])
co.append(C[-1]); du=[9848.9/(len(co)-1)]*(len(co)-1)
route={"code":"Ok","routes":[{"distance":212760.8,"duration":9848.9,"geometry":{"type":"LineString","coordinates":co},"legs":[{"annotation":{"duration":du}}]}]}
osm="".join(f"node\t{i}\t{co[i*4][1]+.002}\t{co[i*4][0]+.003}\t{'Masjid <b>'+str(i) if i%3 else ''}\n" for i in range(1,70))
places=[{"lat":"15.8281","lon":"78.0373","display_name":"Kurnool, Andhra Pradesh, India"},{"lat":"15.9","lon":"78.1","display_name":"Kurnool, Kurnool district, India"}]
fail=[]; ok=lambda b,s:(print(('ok   ' if b else 'FAIL ')+s), b or fail.append(s))
PNG=base64.b64decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==')
BR="""window.calls=[];const S={on:false,active:false,where:'',silent:true,dnd:false,allDay:false,radius:60,fine:true,always:false,battery:false,count:69,next:'Fajr, 5:20 AM',ignored:[],log:'23 Dec, 4:46 PM  Vibrate at Masjid 3'};
window.Android=new Proxy({},{get:(t,k)=>(...a)=>{if(k==='state')return JSON.stringify(S);calls.push([k,...a]);if(k==='setOn')S.on=a[0];}});"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    def page(android=False,scheme='light',w=390):
        c=b.new_context(viewport={'width':w,'height':844},device_scale_factor=2,color_scheme=scheme,timezone_id='Asia/Kolkata',geolocation={'latitude':17.385,'longitude':78.4867,'accuracy':12},permissions=['geolocation'])
        g=c.new_page(); g.set_default_timeout(8000); g.clock.install(time=datetime.datetime(2026,12,23,9,45,tzinfo=datetime.timezone.utc)); g.errs=[]
        g.on('pageerror',lambda e:g.errs.append(str(e)))
        if android: g.add_init_script(BR)
        H={'Access-Control-Allow-Origin':'*'}
        g.route('https://nominatim.openstreetmap.org/**',lambda r:r.fulfill(json=places,headers=H)); g.route('https://router.project-osrm.org/**',lambda r:r.fulfill(json=route,headers=H))
        g.bodies=[]; g.route('https://overpass**/**',lambda r:(g.bodies.append(r.request.post_data),r.fulfill(body=osm,headers=H)))
        g.tiles=[]; g.route('https://tile.openstreetmap.org/**',lambda r:(g.tiles.append(r.request.url),r.fulfill(body=PNG,content_type='image/png')))
        g.route('https://appassets.androidplatform.net/',lambda r:r.fulfill(path='assets/index.html',content_type='text/html')); g.goto('https://appassets.androidplatform.net/'); return g
    over=lambda g:g.evaluate("document.documentElement.scrollWidth<=innerWidth && ['#page','#body'].every(q=>document.querySelector(q).scrollWidth<=document.querySelector(q).clientWidth)")
    # Buttons that are on screen must be big enough for a finger. Map dots are left out: every masjid is also in the list.
    small=lambda g:g.evaluate("[...document.querySelectorAll('button:not(.pin):not(#grab),a.btn,select,input')].filter(e=>{const b=e.getBoundingClientRect();return b.width&&(b.height<44||b.width<44)}).map(e=>e.innerText||e.id)")
    search=lambda g,to='Kurnool':(g.click('#whereto'),g.fill('#to',to),g.click('text=Find masjids on the way'))
    pick=lambda g:g.click('dialog button:has-text("Choose") >> nth=0')
    g=page(); g.wait_for_timeout(200); g.screenshot(path='out/s1.png'); ok(over(g) and not small(g),'home fits the screen '+str(small(g))); ok(len(g.tiles)>0,'map pictures are requested')
    ok(g.is_visible('#credit'),'map credit is visible')
    g.click('#whereto'); g.click('text=Find masjids on the way'); ok(g.is_visible('text=Enter where you'),'empty destination explained'); g.screenshot(path='out/s1b.png'); ok(over(g) and not small(g),'search fits the screen '+str(small(g)))
    g.click('[aria-label=Back]'); search(g); pick(g); g.wait_for_selector('.leg'); g.wait_for_timeout(200)
    names=g.locator('.leg h2').all_inner_texts(); ok(g.inner_text('h1')=='Your location to Kurnool','trip planned'); ok(names==['Dhuhr','Asr','Maghrib'],'prayers '+str(names))
    ok('around%3A2200' in g.bodies[0],'masjid search follows the road'); g.screenshot(path='out/s2.png'); ok(over(g) and not small(g),'trip fits the screen '+str(small(g)))
    ok(g.locator('.pin.best').count()==3 and len(g.get_attribute('#map path.road','d'))>100,'road and best stops are on the map')
    box=g.locator('#over').bounding_box(); sh=g.locator('#sheet').bounding_box(); ends=[g.locator(q).bounding_box() for q in ('.pin.start i','.pin.end i')]; ok(all(box['y']+box['height']<e['y'] and e['y']+e['height']<sh['y'] for e in ends),'the whole road is visible between the title and the panel')
    g.click('#body button:has-text("All masjids")'); n=int(re.search(r'\d+',g.inner_text('.chips button >> nth=1')).group()); ok(g.locator('.mj').count()==n and g.locator('.pin.dot, .pin.best').count()==n and n>30,f'every masjid is in the list and on the map ({n})')
    ts=g.evaluate("[...document.querySelectorAll('.mj .t')].map(e=>{const m=e.innerText.match(/(\\d+):(\\d+) (AM|PM)/);return (m[1]%12+(m[3]=='PM'?12:0))*60+ +m[2]})"); ok(ts==sorted(ts),'listed in the order you pass them')
    ok(g.locator('.mj b:has-text("<b>")').count()>0,'names shown as plain text'); g.wait_for_timeout(100); g.screenshot(path='out/s2b.png'); ok(over(g) and not small(g),'full list fits '+str(small(g)))
    h0=g.locator('#sheet').bounding_box()['height']; g.click('#grab'); g.wait_for_timeout(400); h1=g.locator('#sheet').bounding_box()['height']; ok(h1>h0+100,'panel opens up when its handle is tapped')
    gb=g.locator('#grab').bounding_box(); cr=g.locator('#credit').bounding_box(); cx=cr['x']+cr['width']/2; g.mouse.move(cx,gb['y']+12); g.mouse.down(); g.mouse.move(cx,gb['y']+620,steps=6); g.mouse.up(); g.wait_for_timeout(400); ok(g.locator('#sheet').bounding_box()['height']<200,'panel can be dragged down to see the map, even with the map credit link behind the handle'); g.click('#grab'); g.wait_for_timeout(400)
    # a quick flick: every movement lands before the screen is drawn again
    flick=lambda dy:g.evaluate("dy=>{const e=document.querySelector('#grab'),y=e.getBoundingClientRect().y+12,f=(t,c)=>e.dispatchEvent(new PointerEvent(t,{pointerId:1,clientY:c,bubbles:true}));f('pointerdown',y);f('pointermove',y+dy);f('pointerup',y+dy);e.click()}",dy)
    h0=g.locator('#sheet').bounding_box()['height']; flick(300); g.wait_for_timeout(400); ok(g.locator('#sheet').bounding_box()['height']<200,'a quick flick down lowers the panel'); g.evaluate("document.querySelector('#grab').click()"); g.wait_for_timeout(400); ok(abs(g.locator('#sheet').bounding_box()['height']-h0)<2,'and a tap brings it back')
    x0=g.locator('.pin.start i').bounding_box()['x']; g.mouse.move(60,330); g.mouse.down(); g.mouse.move(130,330,steps=5); g.mouse.up(); g.wait_for_timeout(100); ok(abs(g.locator('.pin.start i').bounding_box()['x']-x0-70)<3 and not g.locator('dialog[open]').count(),'map can be dragged')
    y0=[g.locator(q).bounding_box()['y'] for q in ('.pin.start i','.pin.end i')]; g.click('[aria-label="Zoom in"]'); g.wait_for_timeout(100); y1=[g.locator(q).bounding_box()['y'] for q in ('.pin.start i','.pin.end i')]; ok(abs((y1[1]-y1[0])/(y0[1]-y0[0])-2)<.05,'zoom in doubles the map')
    g.click('.mj .open >> nth=0'); ok('You reach it at' in g.inner_text('dialog') and g.locator('dialog a:has-text("Directions")').count()==1,'a masjid opens with directions'); g.click('dialog >> text=Close')
    g.click('.chips button:has-text("Asr")'); ok(g.locator('.leg h2').all_inner_texts()==['Asr'] and g.is_visible('text=Others for Asr'),'one prayer can be shown on its own')
    g.click('.leg >> text=Add jamaat times'); g.fill('#ja','16:45'); g.click('text=Save times'); ok('4:45 PM' in g.inner_text('#body'),'saved jamaat time shows on the journey')
    g.click('.chips button:has-text("Best stops")')
    with g.expect_download() as dl: g.click('text=Add stops to my calendar')
    ics=open(dl.value.path(),encoding='utf-8',newline='').read(); ok(ics.count('BEGIN:VEVENT')>=2 and ics.count('TRIGGER:-PT15M')==ics.count('BEGIN:VEVENT') and 'Jamaat time not known' in ics,'iPhone: calendar file with an alert for each stop')
    g.reload(); ok(g.is_visible('text=Your location to Kurnool'),'journey survives closing the app (works offline)')
    g.click('[aria-label="New journey"]'); g.wait_for_timeout(100); ok(g.is_visible('text=Back to Kurnool') and g.is_visible('text=Next stop:') and 'Asr starts at' in g.inner_text('#body') or 'is in until' in g.inner_text('#body'),'home shows the next prayer and next stop'); g.screenshot(path='out/s1c.png'); ok(over(g),'home with a journey fits')
    g.click('#nav >> text=Nearby'); g.click('text=Find masjids near me'); g.wait_for_selector('.item'); g.wait_for_timeout(200); g.screenshot(path='out/s3.png'); ok(over(g) and not small(g),'nearby fits '+str(small(g)))
    g.click('.item button >> nth=0'); g.click('text=Add times'); g.fill('#ja','16:30'); g.select_option('#jm','5'); g.click('text=Save times'); ok('jamaat 4:30 PM' in g.inner_text('.item >> nth=0'),'nearby shows next jamaat: '+g.inner_text('.item >> nth=0').replace('\n',' '))
    g.click('text=Share my times'); t=g.input_value('dialog textarea'); g.click('dialog >> text=Close'); ok('"a":"16:30"' in t,'times can be shared')
    g2=page(); g2.click('#nav >> text=Nearby'); g2.click("text=Paste a friend"); g2.fill('#paste',t); g2.click('text=Add these times'); ok('2 masjids added' in g2.inner_text('dialog'),'friend can paste them'); g2.fill('#paste','junk'); g2.click('text=Add these times'); ok('No jamaat times found' in g2.inner_text('dialog'),'junk refused'); g2.click('dialog >> text=Close')
    g2.click('#nav >> text=Silence'); g2.screenshot(path='out/s4.png'); ok(g2.is_visible('text=Set a Schedule'),'iPhone gets Focus steps')
    g2.click('#nav >> text=Journey'); g2.click('text=See an example'); g2.wait_for_timeout(200); g2.screenshot(path='out/s5.png'); ok(g2.is_visible('text=made up') and not g2.locator('text=Add stops to my calendar').count(),'example is labelled and sets no alerts')
    g2.unroute('https://nominatim.openstreetmap.org/**'); g2.route('https://nominatim.openstreetmap.org/**',lambda r:r.abort()); g2.click('[aria-label="New journey"]'); search(g2,'Bidar'); ok(g2.wait_for_selector('[role=alert]').inner_text().startswith("Couldn't reach"),'no internet explained')
    a=page(True,'dark',360); a.click('#nav >> text=Silence'); a.click('text=Turn on'); a.wait_for_timeout(50); a.clock.run_for(400); a.screenshot(path='out/s6.png'); ok(over(a) and a.is_visible('text=Finish setup'),'Android switch and setup')
    a.click('#nav >> text=Journey'); search(a); pick(a); a.wait_for_selector('.leg'); a.click('text=Remind me before each stop'); ks=a.evaluate("calls.map(c=>c[0])"); ok(ks.count('remind')>=2 and 'saveMasjids' in ks,'Android: masjids saved for silencing, a reminder for each stop')
    ws=[c for c in a.evaluate("calls") if c[0]=='stops']; rows=[x.split('\t') for x in ws[-1][1].split('\n')] if ws else []; ok(len(ws)==1 and len(rows)==3 and all(len(x)==4 and x[2]=='0' for x in rows) and [int(x[0]) for x in rows]==sorted(int(x[0]) for x in rows),'Android widget: told the stops once, jamaat not known '+str(rows[:1])); ok('place' in ks,'Android widget: told where the phone is, for prayer times')
    e=page(True); e.click('text=See an example'); e.wait_for_timeout(100); ok([c[1] for c in e.evaluate("calls") if c[0]=='stops']==[''],'Android widget: never shows the made-up example'); a.wait_for_timeout(200); a.screenshot(path='out/s7.png'); ok(over(a) and not small(a),'small dark phone fits '+str(small(a)))
    tiny=page(w=320); search(tiny); pick(tiny); tiny.wait_for_selector('.leg'); tiny.wait_for_timeout(200); tiny.screenshot(path='out/s9.png'); ok(over(tiny) and not small(tiny),'narrowest phone fits '+str(small(tiny)))
    w=page(w=1180); w.click('text=See an example'); w.wait_for_timeout(200); w.screenshot(path='out/s8.png'); ok(over(w) and w.locator('#sheet').bounding_box()['width']==400,'iPad puts the panel beside the map')
    # live-map behaviour: servers that fail once, long lists, places that may not be masjids
    f=page(); f.unroute('https://overpass**/**'); n=[0]; many=osm+"node\t900\t17.383\t78.4867\tAlamgiri\t\t\t\n"
    f.route('https://overpass**/**',lambda r:(n.__setitem__(0,n[0]+1),r.fulfill(status=504,body='busy',headers={'Access-Control-Allow-Origin':'*'}) if n[0]<3 else r.fulfill(body=many,headers={'Access-Control-Allow-Origin':'*'})))
    search(f); f.click('dialog button:has-text("Choose") >> nth=0'); f.wait_for_timeout(300); f.clock.run_for(5000); f.wait_for_timeout(300); f.clock.run_for(9000)
    f.wait_for_selector('.leg, [role=alert]'); ok(f.locator('.leg').count()>0 and n[0]==3,'both map servers busy once: tried again by itself')
    f.click('#nav >> text=Nearby'); f.click('text=Find masjids near me'); f.wait_for_selector('.item'); ok('may not be a masjid' in f.inner_text('.item:has-text("Alamgiri")'),'unconfirmed place says so')
    # every map server down: the prayer times must still be shown, and it must not claim there are no masjids
    d=page(); d.unroute('https://overpass**/**'); down=[True]; d.route('https://overpass**/**',lambda r:r.abort() if down[0] else r.fulfill(body=osm,headers={'Access-Control-Allow-Origin':'*'}))
    search(d); d.click('dialog button:has-text("Choose") >> nth=0'); d.wait_for_timeout(300); d.clock.run_for(5000); d.wait_for_timeout(300); d.clock.run_for(9000); d.wait_for_selector('[role=alert]')
    ok(d.locator('.leg').count()==3,'masjid map down: prayer times still shown'); ok('No masjid is on the map' not in d.inner_text('#body') and 'busy' in d.inner_text('[role=alert]'),'masjid map down: says busy, not "no masjid" or "check your internet"')
    d.reload(); ok('No masjid is on the map' not in d.inner_text('#body'),'still honest after reopening'); down[0]=False
    if d.locator('text=Look for masjids again').count(): d.click('text=Look for masjids again'); d.wait_for_timeout(300)
    ok(d.locator('.stop').count()>0,'masjids can be loaded later without planning again')
    for x in (g,g2,a,f,d,w,tiny): ok(not x.errs,'no script errors '+str(x.errs))
print('ALL PASS' if not fail else fail); sys.exit(len(fail))
