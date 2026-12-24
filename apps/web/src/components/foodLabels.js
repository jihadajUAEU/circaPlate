const arabic = {
  milk:"الحليب", gluten:"الغلوتين", nuts:"المكسرات", eggs:"البيض", soy:"الصويا", fish:"السمك",
  shellfish:"المحار والقشريات", sesame:"السمسم",
  missing_temp:"أدخل درجة الحرارة المقاسة بالدرجة المئوية",
  missing_hours:"أدخل مدة الحفظ بالساعات",
  danger_zone:"درجة الحرارة بين ٥ و٦٠ مئوية لهذا الصنف عالي الخطورة",
  packaging:"تحقق من أن العبوة مغطاة أو محكمة الإغلاق",
  expired:"انتهت الصلاحية. استبعد الصنف أو حوّله للمعالجة فقط",
  expiry_unknown:"تحقق من تاريخ الصلاحية",
  unchecked:"أكد التحقق من الحرارة والتغليف ومسببات الحساسية",
};
export const foodLabel = (code, t, fallback = code) => t(fallback, arabic[code] || fallback);
