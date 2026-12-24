import json,sys,datetime,os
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
BR="""window.calls=[];const S={on:false,active:false,where:'',silent:true,dnd:false,allDay:false,radius:60,fine:true,always:false,battery:false,count:69,next:'Fajr, 5:20 AM',ignored:[],log:'23 Dec, 4:46 PM  Vibrate at Masjid 3'};
window.Android=new Proxy({},{get:(t,k)=>(...a)=>{if(k==='state')return JSON.stringify(S);calls.push([k,...a]);if(k==='setOn')S.on=a[0];}});"""
with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    def page(android=False,scheme='light',w=390):
        c=b.new_context(viewport={'width':w,'height':844},device_scale_factor=2,color_scheme=scheme,timezone_id='Asia/Kolkata',geolocation={'latitude':17.385,'longitude':78.4867,'accuracy':12},permissions=['geolocation'])
        g=c.new_page(); g.clock.install(time=datetime.datetime(2026,12,23,9,45,tzinfo=datetime.timezone.utc)); g.errs=[]
        g.on('pageerror',lambda e:g.errs.append(str(e)))
        if android: g.add_init_script(BR)
        H={'Access-Control-Allow-Origin':'*'}
        g.route('https://nominatim.openstreetmap.org/**',lambda r:r.fulfill(json=places,headers=H)); g.route('https://router.project-osrm.org/**',lambda r:r.fulfill(json=route,headers=H))
        g.bodies=[]; g.route('https://overpass**/**',lambda r:(g.bodies.append(r.request.post_data),r.fulfill(body=osm,headers=H)))
        g.route('https://appassets.androidplatform.net/',lambda r:r.fulfill(path='assets/index.html',content_type='text/html')); g.goto('https://appassets.androidplatform.net/'); return g
    over=lambda g:g.evaluate("document.documentElement.scrollWidth<=innerWidth && document.querySelector('#main').scrollWidth<=document.querySelector('#main').clientWidth")
    g=page(); g.screenshot(path='out/s1.png'); ok(over(g),'home fits the screen')
    g.click('text=Find masjids on the way'); ok(g.is_visible('text=Enter where you'),'empty destination explained')
    g.fill('#to','Kurnool'); g.click('text=Find masjids on the way'); g.click('dialog button:has-text("Choose") >> nth=0'); g.wait_for_selector('.leg')
    ok(g.inner_text('h1')=='Your location to Kurnool','trip planned'); ok(g.locator('.leg h2').all_inner_texts()==['Dhuhr','Asr','Maghrib','Isha'] or g.locator('.leg h2').all_inner_texts()==['Dhuhr','Asr','Maghrib'],'prayers '+str(g.locator('.leg h2').all_inner_texts()))
    ok(g.locator('b:has-text("<b>")').count()+g.locator('h3:has-text("<b>")').count()>0,'names shown as plain text'); ok('around%3A2200' in g.bodies[0],'masjid search follows the road')
    g.screenshot(path='out/s2.png'); ok(over(g),'trip fits the screen')
    asr=g.locator('.leg').nth(1); asr.locator('text=Add jamaat times').first.click(); g.fill('#ja','16:45'); g.click('text=Save times'); ok('Jamaat' in asr.inner_text() and '4:45 PM' in asr.inner_text(),'saved jamaat time shows on the journey')
    g.reload(); ok(g.is_visible('text=Your location to Kurnool'),'journey survives closing the app (works offline)')
    g.click('#nav >> text=Nearby'); g.click('text=Find masjids near me'); g.wait_for_selector('.item'); g.screenshot(path='out/s3.png'); ok(over(g),'nearby fits')
    g.click('.item button >> nth=0'); g.click('text=Add times'); g.fill('#ja','16:30'); g.select_option('#jm','5'); g.click('text=Save times'); ok('jamaat 4:30 PM' in g.inner_text('.item >> nth=0'),'nearby shows next jamaat: '+g.inner_text('.item >> nth=0').replace('\n',' '))
    g.click('text=Share my times'); t=g.input_value('dialog textarea'); g.click('dialog >> text=Close'); ok('"a":"16:30"' in t,'times can be shared')
    g2=page(); g2.click('#nav >> text=Nearby'); g2.click("text=Paste a friend"); g2.fill('#paste',t); g2.click('text=Add these times'); ok('2 masjids added' in g2.inner_text('dialog'),'friend can paste them'); g2.fill('#paste','junk'); g2.click('text=Add these times'); ok('No jamaat times found' in g2.inner_text('dialog'),'junk refused'); g2.click('dialog >> text=Close')
    g2.click('#nav >> text=Silence'); g2.screenshot(path='out/s4.png'); ok(g2.is_visible('text=Set a Schedule'),'iPhone gets Focus steps')
    g2.click('#nav >> text=Journey'); g2.click('text=See an example'); g2.screenshot(path='out/s5.png',full_page=False); ok(g2.is_visible('text=made up'),'example is labelled')
    g2.unroute('https://nominatim.openstreetmap.org/**'); g2.route('https://nominatim.openstreetmap.org/**',lambda r:r.abort()); g2.click('text=New journey'); g2.fill('#to','Bidar'); g2.click('text=Find masjids on the way'); ok(g2.wait_for_selector('[role=alert]').inner_text().startswith("Couldn't reach"),'no internet explained')
    a=page(True,'dark',360); a.click('#nav >> text=Silence'); a.click('text=Turn on'); a.wait_for_timeout(50); a.clock.run_for(400); a.screenshot(path='out/s6.png'); ok(over(a) and a.is_visible('text=Finish setup'),'Android switch and setup'); 
    a.click('#nav >> text=Journey'); a.fill('#to','Kurnool'); a.click('text=Find masjids on the way'); a.click('dialog button:has-text("Choose") >> nth=0'); a.wait_for_selector('.leg'); a.locator('button:has-text("Remind me"):visible').first.click(); ks=a.evaluate("calls.map(c=>c[0])"); ok('remind' in ks and 'saveMasjids' in ks,'route masjids saved for silencing, reminder set'); a.screenshot(path='out/s7.png')
    # live-map behaviour: servers that fail once, long lists, places that may not be masjids
    f=page(); f.unroute('https://overpass**/**'); n=[0]; many=osm+"node\t900\t17.383\t78.4867\tAlamgiri\t\t\t\n"
    f.route('https://overpass**/**',lambda r:(n.__setitem__(0,n[0]+1),r.fulfill(status=504,body='busy',headers={'Access-Control-Allow-Origin':'*'}) if n[0]<3 else r.fulfill(body=many,headers={'Access-Control-Allow-Origin':'*'})))
    f.fill('#to','Kurnool'); f.click('text=Find masjids on the way'); f.click('dialog button:has-text("Choose") >> nth=0'); f.wait_for_timeout(300); f.clock.run_for(5000); f.wait_for_timeout(300); f.clock.run_for(9000)
    f.wait_for_selector('.leg, [role=alert]'); ok(f.locator('.leg').count()>0 and n[0]==3,'both map servers busy once: tried again by itself')
    sm=f.locator('summary').all_inner_texts(); ok(any(' of ' in x for x in sm),'says how many masjids are not shown: '+str(sm))
    f.click('#nav >> text=Nearby'); f.click('text=Find masjids near me'); f.wait_for_selector('.item'); ok('may not be a masjid' in f.inner_text('.item:has-text("Alamgiri")'),'unconfirmed place says so')
    # every map server down: the prayer times must still be shown, and it must not claim there are no masjids
    d=page(); d.unroute('https://overpass**/**'); down=[True]; d.route('https://overpass**/**',lambda r:r.abort() if down[0] else r.fulfill(body=osm,headers={'Access-Control-Allow-Origin':'*'}))
    d.fill('#to','Kurnool'); d.click('text=Find masjids on the way'); d.click('dialog button:has-text("Choose") >> nth=0'); d.wait_for_timeout(300); d.clock.run_for(5000); d.wait_for_timeout(300); d.clock.run_for(9000); d.wait_for_selector('[role=alert]')
    ok(d.locator('.leg').count()==3,'masjid map down: prayer times still shown'); ok('No masjid is on the map' not in d.inner_text('#main') and 'busy' in d.inner_text('[role=alert]'),'masjid map down: says busy, not "no masjid" or "check your internet"')
    d.reload(); ok('No masjid is on the map' not in d.inner_text('#main'),'still honest after reopening'); down[0]=False
    if d.locator('text=Look for masjids again').count(): d.click('text=Look for masjids again'); d.wait_for_timeout(300)
    ok(d.locator('.stop').count()>0,'masjids can be loaded later without planning again')
    for x in (g,g2,a,f,d): ok(not x.errs,'no script errors '+str(x.errs))
print('ALL PASS' if not fail else fail); sys.exit(len(fail))
