import in.sukoon.app.*; import java.util.*;
public class T {
  static int bad; static void ok(boolean b, String s){ System.out.println((b?"ok   ":"FAIL ")+s); if(!b) bad++; }
  static String hm(long t, TimeZone z){ java.text.SimpleDateFormat f=new java.text.SimpleDateFormat("H:mm"); f.setTimeZone(z); return f.format(new Date(t)); }
  public static void main(String[] a){
    TimeZone z=TimeZone.getTimeZone("Asia/Kolkata"); double la=17.385, lo=78.4867;
    Calendar c=Calendar.getInstance(z); c.set(2026,11,23,9,0,0);
    int[] back={5,5,5,10,5}; String[] want={"5:25","12:16","16:12","17:48","19:06"}; List<PrayerTimes.Window> w=PrayerTimes.forDay(c,la,lo,true);
    for(int i=0;i<5;i++){ String g=hm(w.get(i).start+back[i]*60000,z); String[] p=want[i].split(":"),q=g.split(":");
      int d=Math.abs(Integer.parseInt(p[0])*60+Integer.parseInt(p[1])-Integer.parseInt(q[0])*60-Integer.parseInt(q[1])); ok(d<=2,w.get(i).name+" published "+want[i]+" got "+g); }
    c.set(2026,11,23,23,50,0); ok(PrayerTimes.next(c.getTimeInMillis(),z,la,lo,true).name.equals("Fajr"),"after Isha, next is tomorrow's Fajr");
    c.set(2026,11,23,13,30,0); ok(PrayerTimes.current(c.getTimeInMillis(),z,la,lo,true).name.equals("Dhuhr"),"1:30pm is Dhuhr");
    c.set(2026,11,23,10,0,0); ok(PrayerTimes.current(c.getTimeInMillis(),z,la,lo,true)==null,"10am: not watching");
    for(int d=0;d<366;d++){ Calendar k=Calendar.getInstance(z); k.set(2027,0,1,9,0,0); k.add(Calendar.DAY_OF_YEAR,d); List<PrayerTimes.Window> x=PrayerTimes.forDay(k,la,lo,true); long prev=0; if(x.size()!=5){ok(false,"day "+d);} for(PrayerTimes.Window y:x){ if(y.end<=y.start||y.start<=prev) ok(false,"order "+d); prev=y.start; } }
    ok(true,"366 days: five windows in order");
    List<Masjid> m=Masjid.fromOsm("node\t1\t17.3616\t78.4747\tMecca Masjid\nway\t2\t17.4\t78.4\t\nrubbish\nnode\t3\tx\ty\tBad\n<html>\t\n");
    ok(m.size()==2&&m.get(1).name.equals("Unnamed masjid")&&!m.get(0).id.equals(m.get(1).id),"map data parsed, junk skipped");
    ok(Masjid.parse(m.get(0).line()).name.equals("Mecca Masjid"),"saved and read back");
    double dist=m.get(0).metresTo(17.3625,78.4747); ok(Math.abs(dist-100)<2,"distance 100 m, got "+Math.round(dist));
    Decider d=new Decider(false); int r=0; ok(d.reading(30,15,60,1000)==0&&d.reading(200,15,60,11000)==0&&d.reading(30,15,60,21000)==0,"driving past does not silence");
    d=new Decider(false); d.reading(30,15,60,0+1); d.reading(30,15,60,10000); ok(d.reading(30,15,60,21000)==1,"arrive and stay 20s: quiet");
    ok(d.reading(900,300,60,40000)==0&&d.reading(900,300,60,90000)==0&&d.inside(),"vague indoor readings do not unmute");
    ok(d.reading(100,20,60,100000)==0&&d.reading(100,20,60,130000)==0,"40 m drift does not unmute");
    ok(d.reading(300,20,60,140000)==0&&d.reading(40,20,60,150000)==0&&d.reading(300,20,60,160000)==0&&d.inside(),"one stray reading does not unmute");
    ok(d.reading(350,20,60,181000)==2,"walking away: sound back");
    // widget: prayer times from the window list, without the few minutes the watch adds in front
    java.text.SimpleDateFormat f=new java.text.SimpleDateFormat("h:mm a",Locale.ENGLISH); f.setTimeZone(z);
    c.set(2026,11,23,14,0,0); c.set(Calendar.MILLISECOND,0); long now=c.getTimeInMillis(), H=3600000L, asr=w.get(2).start+5*60000L;
    NextUp n=NextUp.of(now,z,true,la,lo,true,""); ok(n.title.equals("Asr "+f.format(new Date(asr))),"widget: next prayer, got "+n.title); ok(n.changes==asr,"widget: changes when Asr starts");
    ok(!n.note.contains("stop"),"widget: no journey, no stop");
    c.set(2026,11,23,23,50,0); ok(NextUp.of(c.getTimeInMillis(),z,true,la,lo,true,"").title.startsWith("Fajr 5:2"),"widget: after Isha comes tomorrow's Fajr");
    ok(NextUp.of(now,z,true,la,lo,false,"").changes<asr,"widget: Shafi Asr is earlier");
    n=NextUp.of(now,z,false,la,lo,true,""); ok(n.title.indexOf(':')<0&&n.note.contains("location"),"widget: unknown location shows no times");
    String far=(now+2*H)+"\tFar Masjid\t"+(now+2*H+600000)+"\t1", near=(now+H)+"\tNear Masjid\t0\t1", gone=(now-H)+"\tPassed Masjid\t0\t1";
    n=NextUp.of(now,z,true,la,lo,true,far+"\n"+gone+"\n"+near); ok(n.note.contains("3:00 PM")&&n.note.contains("Near Masjid")&&!n.note.contains("Passed"),"widget: next stop is the nearest one ahead, got "+n.note);
    ok(n.note.contains("Jamaat time not known"),"widget: unknown jamaat is said"); ok(n.changes==now+H,"widget: changes when you reach the stop");
    ok(NextUp.of(now,z,true,la,lo,true,far).note.contains("Jamaat 4:10 PM"),"widget: known jamaat time shown");
    ok(NextUp.of(now,z,true,la,lo,true,(now+H)+"\tPlace\t0\t0").note.contains("may not be a masjid"),"widget: unclear place says so");
    ok(!NextUp.of(now,z,true,la,lo,true,gone+"\nrubbish\nx\ty\tz\tq").note.contains("stop"),"widget: finished journey and junk ignored");
    System.out.println(bad==0?"ALL PASS":bad+" FAILED"); System.exit(bad);
  }}
