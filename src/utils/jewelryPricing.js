const getMetalRate = (settings, metalName, karat) => {
  const normalizedName = String(metalName || 'Gold').trim().toLowerCase();
  const normalized = `${metalName || 'Gold'} ${karat || ''}`.trim().toLowerCase();
  const match = settings.metals.find((metal) => metal.name.toLowerCase() === normalized)
    || settings.metals.find((metal) => metal.name.toLowerCase() === normalizedName)
    || settings.metals.find((metal) => metal.name.toLowerCase().startsWith(normalizedName));
  return Number(match?.pricePerGram || 0);
};

const getLabour = (settings, metalName, jewelleryType, netWeight) => {
  if (String(metalName || '').toLowerCase().includes('silver')) return 0;
  const group = String(metalName || '').toLowerCase().includes('platinum') ? settings.platinumLabour : settings.goldLabour;
  const kind = ['bracelet', 'necklace'].includes(String(jewelleryType || '').toLowerCase()) ? 'braceletNecklace' : 'ringPendantEarring';
  return netWeight < 2 ? Number(group?.minimum || 0) : netWeight * Number(group?.[kind] || 0);
};

const netWeightFactors = { '9K': 0.586, '10K': 0.596, '14K': 0.673, '18K': 0.798, '24K': 1, '925': 0.536, PT950: 1.111 };
const calculateMetalNetWeight = (referenceWeight, metalName, karat, settings) => {
  const normalizedMetal = String(metalName || 'Gold').trim().toLowerCase();
  const effectiveKarat = karat || (normalizedMetal.includes('platinum') ? 'PT950' : normalizedMetal.includes('silver') ? '925' : '14K');
  const combinedName = `${metalName || 'Gold'} ${effectiveKarat}`.trim().toLowerCase();
  const configured = settings.metals.find((metal) => metal.name.toLowerCase() === combinedName)
    || (normalizedMetal.includes('platinum') || normalizedMetal.includes('silver')
      ? settings.metals.find((metal) => metal.name.toLowerCase().startsWith(normalizedMetal))
      : null);
  const factor = configured?.netWeightFactorFrom14K ?? netWeightFactors[String(effectiveKarat).toUpperCase()];
  return Number(referenceWeight || 0) * (factor ?? 1);
};

const getEffectiveTotalDiamondWeight = (product) => {
  const total = Number(product?.totalDiamondWeight || 0);
  if (total > 0) return total;
  return Number(product?.centerDiamondWeight || 0) + Number(product?.sideDiamondWeight || 0);
};

const getPriceBreakdown = (product, settings, variation = null) => {
  const metalName = variation?.type || product.metalName;
  const karat = variation?.karat || product.karat;
  const referenceNetWeight14K = Number(product.referenceNetWeight14K ?? product.netWeight ?? 0);
  const netWeight = calculateMetalNetWeight(referenceNetWeight14K, metalName, karat, settings);
  const totalDiamondWeight = getEffectiveTotalDiamondWeight(product);
  const grossWeight = netWeight + totalDiamondWeight * 0.20;
  const metalRatePerGram = getMetalRate(settings, metalName, karat);
  const metalCost = netWeight * metalRatePerGram;
  const labourSettings = String(metalName || '').toLowerCase().includes('silver')
    ? null
    : String(metalName || '').toLowerCase().includes('platinum') ? settings.platinumLabour : settings.goldLabour;
  const labourType = netWeight < 2 ? 'minimum' : ['bracelet', 'necklace'].includes(String(product.jewelleryType || '').toLowerCase()) ? 'braceletNecklace' : 'ringPendantEarring';
  const labourRate = labourSettings ? Number(labourSettings[labourType] || 0) : 0;
  const labourCharge = !labourSettings ? 0 : labourType === 'minimum' ? labourRate : netWeight * labourRate;
  const salePriceAddon = Number(product.manualSalePrice || 0);
  const centerDiamondPrice = Number(product.centerDiamondPrice || 0);
  const sideDiamondPrice = Number(product.sideDiamondPrice || 0);
  const totalDiamondPrice = Number(product.totalDiamondPrice || 0);
  const otherCharges = Number(product.otherCharges || 0);
  const subtotal = salePriceAddon + metalCost + centerDiamondPrice + sideDiamondPrice + totalDiamondPrice + labourCharge + otherCharges;
  const discountPercentage = Number(product.discount || 0);
  const discountAmount = subtotal * discountPercentage / 100;
  return {
    metalName,
    karat,
    referenceNetWeight14K,
    netWeight: Math.round(netWeight * 10000) / 10000,
    grossWeight: Math.round(grossWeight * 10000) / 10000,
    totalDiamondWeight,
    metalRatePerGram,
    metalCost: Math.round(metalCost * 100) / 100,
    salePriceAddon,
    centerDiamondPrice,
    sideDiamondPrice,
    totalDiamondPrice,
    labourMode: !labourSettings ? 'included' : labourType === 'minimum' ? 'minimum' : 'perGram',
    labourRate,
    labourCharge: Math.round(labourCharge * 100) / 100,
    otherCharges,
    subtotal: Math.round(subtotal * 100) / 100,
    discountPercentage,
    discountAmount: Math.round(discountAmount * 100) / 100,
    finalPrice: Math.round((subtotal - discountAmount) * 100) / 100
  };
};

const calculateProductPrice = (product, settings) => {
  if (!product.pricingEnabled) return product;
  const referenceWeight = Number(product.referenceNetWeight14K ?? product.netWeight ?? 0);
  const netWeight = calculateMetalNetWeight(referenceWeight, product.metalName, product.karat, settings);
  const metalPercentage = Number(product.metalPercentage ?? 100);
  const metalCost = netWeight * getMetalRate(settings, product.metalName, product.karat);
  const labour = getLabour(settings, product.metalName, product.jewelleryType, netWeight);
  const total = Number(product.manualSalePrice || 0) + metalCost + Number(product.centerDiamondPrice || 0) + Number(product.sideDiamondPrice || 0) + Number(product.totalDiamondPrice || 0) + labour + Number(product.otherCharges || 0);
  product.regularPrice = Math.round(total * 100) / 100;
  const discount = Number(product.discount || 0);
  product.salePrice = discount > 0 ? Math.round(total * (1 - discount / 100) * 100) / 100 : product.regularPrice;
  product.referenceNetWeight14K = referenceWeight;
  product.netWeight = Math.round(netWeight * 10000) / 10000;
  const totalDiamondWeight = getEffectiveTotalDiamondWeight(product);
  if (totalDiamondWeight > 0 || netWeight > 0) {
    product.grossWeight = Math.round((netWeight + totalDiamondWeight * 0.20) * 10000) / 10000;
  }
  product.fineWeight = Math.round(netWeight * metalPercentage / 100 * 10000) / 10000;
  if (Array.isArray(product.metalVariations)) {
    product.metalVariations.forEach((variation) => {
      const variationName = variation.type || product.metalName;
      const variationKarat = variation.karat || product.karat;
      const variationNetWeight = calculateMetalNetWeight(referenceWeight, variationName, variationKarat, settings);
      const variationMetalCost = variationNetWeight * getMetalRate(settings, variationName, variationKarat);
      const variationLabour = getLabour(settings, variationName, product.jewelleryType, variationNetWeight);
      const variationTotal = Number(product.manualSalePrice || 0) + variationMetalCost + Number(product.centerDiamondPrice || 0) + Number(product.sideDiamondPrice || 0) + Number(product.totalDiamondPrice || 0) + variationLabour + Number(product.otherCharges || 0);
      variation.regularPrice = Math.round(variationTotal * 100) / 100;
      variation.salePrice = discount > 0 ? Math.round(variationTotal * (1 - discount / 100) * 100) / 100 : variation.regularPrice;
      variation.netWeight = Math.round(variationNetWeight * 10000) / 10000;
      variation.grossWeight = Math.round((variationNetWeight + totalDiamondWeight * 0.20) * 10000) / 10000;
      variation.fineWeight = Math.round(variationNetWeight * metalPercentage / 100 * 10000) / 10000;
    });
  }
  return product;
};

module.exports = { calculateProductPrice, getPriceBreakdown };
