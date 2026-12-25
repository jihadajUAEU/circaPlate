const labels={"Shelter A":"ملجأ أ","Shelter B":"ملجأ ب","Shelter C":"ملجأ ج","Creekside banquet kitchen":"مطبخ الخور","Vegetable rice":"أرز بالخضار","Vegetable stew":"يخنة خضار","Flatbread":"خبز","Lentil soup":"شوربة العدس","Dairy sauce":"صلصة الألبان","Tier 2 Canteen":"مقصف المستوى الثاني","Tier 3 Compost":"تسميد المستوى الثالث"};
export const localName=(v,t)=>t(v,labels[v]||v);
