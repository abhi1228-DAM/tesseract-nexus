// Tesseract Nexus • mechanical envelope only, in mm.
// OpenSCAD: set count = 1 or 3. Set part = "slider", "guide" or "assembly".
// No motor-specific mount, shaft spline, fasteners or hard stops yet.
count = 3;
part = "assembly";
pitch = 40;
cap = 36;
stem = 7;
clearance = 0.35;   // nominal per side, test with a coupon
radius = 8;
rod = 20;
angle = 0;          // degrees, a kinematic study only
vary = false;       // stagger angles across an array for display
$fn = 32;
width = count*pitch + 18;
assert(count==1 || count==3);
assert(cap<pitch && stem+2*clearance<cap && clearance>0);
assert(abs(angle)<=30 && rod>radius);
function tipx(a) = -radius+radius*cos(a);
function tipz(a) = 21+radius*sin(a);
function pivot(a) = tipz(a)+sqrt(rod*rod-tipx(a)*tipx(a));

module along_y(x,y,z,r,d) {
  translate([x,y,z]) rotate([-90,0,0]) cylinder(r=r,h=d);
}
module link(x1,z1,x2,z2,y,d) {
  hull() {
    along_y(x1,y,z1,2.3,d);
    along_y(x2,y,z2,2.3,d);
  }
}
module places(){
  for(i=[0:count-1],j=[0:count-1])
    translate([(i-(count-1)/2)*pitch,(j-(count-1)/2)*pitch,0]) children();
}
module slider() {
  difference() {
    union() {
      // Top of stem extends into the platform by 0.2 mm.
      translate([-stem/2,-stem/2,-3]) cube([stem,stem,31.2]);
      translate([0,0,28]) hull()
        for(i=[-1,1],j=[-1,1])
          translate([i*(cap/2-2),j*(cap/2-2),0]) cylinder(r=2,h=4);
    }
    along_y(0,-stem,0,1.15,2*stem);
  }
}
module guide(){
  slot=stem+2*clearance;
  difference(){
    translate([-width/2,-width/2,0]) cube([width,width,9]);
    places() translate([-slot/2,-slot/2,-1]) cube([slot,slot,11]);
  }
}
module cell(a){
  z=pivot(a);
  assert(z+28>59 && z+3<50);
  color("#35baba") translate([0,0,z]) slider();
  // Generic micro servo envelope: replace with your measured body before CAD release.
  color("#28548b") translate([-17,4,3]) cube([23,12,26]);
  color("silver") along_y(-radius,0,21,2,4);
  color("ivory") link(-radius,21,tipx(a),tipz(a),0,2);
  color("silver") link(tipx(a),tipz(a),0,z,-7,2);
  color("#df9520") {
    along_y(tipx(a),-7.5,tipz(a),1,10);
    along_y(0,-7.5,z,1,11.5);
  }
}
echo(geometry_stroke_mm=pivot(30)-pivot(-30));
if(part=="slider") translate([0,0,32]) rotate([180,0,0]) slider();
else if(part=="guide") guide();
else if(part=="assembly"){
  color("#182b39") translate([-width/2,-width/2,0]) cube([width,width,3]);
  color("#354b56") for(i=[-1,1],j=[-1,1])
    translate([i*(width/2-5), j*(width/2-5), 3]) cylinder(r=3,h=47);
  color("#536b79",0.65) translate([0,0,50]) guide();
  for(i=[0:count-1],j=[0:count-1])
    translate([(i-(count-1)/2)*pitch,(j-(count-1)/2)*pitch,0])
      cell(vary? 27*sin((i*count+j)*47):angle);
}
else assert(false,"Unknown part");
