const Product = require('../models/productModel');
const Wishlist = require('../models/wishlistModel');
const { AppError } = require('../utils/errorHandler');
const MetalPricing = require('../models/metalPricingModel');
const { calculateProductPrice, getPriceBreakdown } = require('../utils/jewelryPricing');

const toBoolean = (value) => value === true || value === 'true' || value === 'on';
const toNumberOrUndefined = (value) => {
  if (value === undefined || value === null || value === '') return undefined;
  return Number(value);
};

const parseExistingImages = (existingImages) => {
  if (!existingImages) return [];
  if (Array.isArray(existingImages)) return existingImages;

  try {
    const parsed = JSON.parse(existingImages);
    return Array.isArray(parsed) ? parsed : [];
  } catch (error) {
    return [];
  }
};

const isHttpUrl = (value) => typeof value === 'string' && /^https?:\/\//i.test(value.trim());

const attachPriceBreakdowns = async (productObj) => {
  if (!productObj.pricingEnabled) return productObj;
  const settings = await MetalPricing.findOne({ key: 'default' });
  if (!settings) return productObj;
  productObj.priceBreakdown = getPriceBreakdown(productObj, settings);
  productObj.pricingSettings = {
    metals: settings.metals,
    goldLabour: settings.goldLabour,
    platinumLabour: settings.platinumLabour
  };
  productObj.metalVariations = (productObj.metalVariations || []).map((variation) => ({
    ...variation,
    priceBreakdown: getPriceBreakdown(productObj, settings, variation)
  }));
  return productObj;
};

const parseMediaUrlList = (value) => {
  if (!value) return [];
  if (Array.isArray(value)) {
    return value.flatMap(parseMediaUrlList);
  }
  if (typeof value !== 'string') return [];

  const trimmed = value.trim();
  if (!trimmed) return [];

  if (trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed);
      return Array.isArray(parsed) ? parsed.flatMap(parseMediaUrlList) : [];
    } catch (error) {
      return [];
    }
  }

  return trimmed
    .split(/[\n,]+/)
    .map((url) => url.trim())
    .filter(isHttpUrl);
};

const toImageObjects = (urls, name, prefix = 'Image') =>
  urls.map((url, index) => ({
    url: url.trim(),
    alt: `${name || 'Product'} ${prefix} ${index + 1}`
  }));

const resolveVideoUrl = (...candidates) => {
  for (const candidate of candidates) {
    if (!candidate || typeof candidate !== 'string') continue;
    const value = candidate.trim();
    if (value) return value;
  }
  return undefined;
};

const normalizeVariation = (variation, index, body) => {
  const existingImages = parseExistingImages(variation.existingImages);
  const uploadedImages = body.variationImages?.[index] || [];
  const urlImages = toImageObjects(
    parseMediaUrlList(variation.imageUrls || body[`metalVariations[${index}][imageUrls]`]),
    body.name,
    `Variation ${index + 1} Image`
  );
  const videoUrl = resolveVideoUrl(
    body.variationVideoUrls?.[index],
    variation.existingVideoUrl,
    variation.videoUrl,
    variation.externalVideoUrl
  );

  return {
    type: variation.type,
    color: variation.color,
    karat: variation.karat,
    regularPrice: toNumberOrUndefined(variation.regularPrice),
    salePrice: toNumberOrUndefined(variation.salePrice),
    additionalInfo: variation.additionalInfo,
    images: [...existingImages, ...uploadedImages, ...urlImages],
    videoUrl
  };
};

const buildProductPayload = (body, currentProduct = null) => {
  const payload = {
    name: body.name,
    sku: body.sku,
    categoryName: body.categoryName,
    size: body.size,
    stock: toNumberOrUndefined(body.stock),
    regularPrice: toNumberOrUndefined(body.regularPrice),
    salePrice: toNumberOrUndefined(body.salePrice),
    manualSalePrice: toBoolean(body.pricingEnabled)
      ? (Number(body.manualSalePrice ?? body.salePrice) || 0)
      : toNumberOrUndefined(body.manualSalePrice),
    discount: toNumberOrUndefined(body.discount) || 0,
    bestSeller: toBoolean(body.bestSeller),
    topProduct: toBoolean(body.topProduct),
    metalVariations: Array.isArray(body.metalVariations)
      ? body.metalVariations.map((variation, index) => normalizeVariation(variation, index, body))
      : body.metalVariations,
    videoUrl: resolveVideoUrl(
      typeof body.videoUrl === 'string' && (body.videoUrl.startsWith('/public/') || isHttpUrl(body.videoUrl))
        ? body.videoUrl
        : undefined,
      body.externalVideoUrl,
      body.existingVideoUrl
    ) ?? (body.existingVideoUrl === '' ? '' : undefined),
    description: body.description,
    pricingEnabled: toBoolean(body.pricingEnabled),
    metalName: body.metalName,
    karat: body.karat,
    jewelleryType: body.jewelleryType,
    grossWeight: toNumberOrUndefined(body.grossWeight),
    netWeight: toNumberOrUndefined(body.netWeight),
    referenceNetWeight14K: toNumberOrUndefined(body.referenceNetWeight14K),
    metalPercentage: toNumberOrUndefined(body.metalPercentage),
    centerDiamondWeight: toNumberOrUndefined(body.centerDiamondWeight),
    sideDiamondWeight: toNumberOrUndefined(body.sideDiamondWeight),
    totalDiamondWeight: toNumberOrUndefined(body.totalDiamondWeight),
    centerDiamondPrice: toNumberOrUndefined(body.centerDiamondPrice),
    sideDiamondPrice: toNumberOrUndefined(body.sideDiamondPrice),
    totalDiamondPrice: toNumberOrUndefined(body.totalDiamondPrice),
    otherCharges: toNumberOrUndefined(body.otherCharges)
  };

  const keptImages = body.existingImages
    ? parseExistingImages(body.existingImages)
    : currentProduct?.images || [];
  const uploadedImages = body.images || [];
  const urlImages = toImageObjects(parseMediaUrlList(body.imageUrls), body.name);

  payload.images = [...keptImages, ...uploadedImages, ...urlImages];

  Object.keys(payload).forEach((key) => {
    if (payload[key] === undefined) delete payload[key];
  });

  return payload;
};

// Create a new product
exports.createProduct = async (req, res, next) => {
  try {
    // Create new product
    const payload = buildProductPayload(req.body);
    if (payload.pricingEnabled) calculateProductPrice(payload, await MetalPricing.findOne({ key: 'default' }) || { metals: [], goldLabour: {}, platinumLabour: {} });
    const newProduct = await Product.create(payload);

    res.status(201).json({
      status: 'success',
      data: {
        product: newProduct
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Get all products
exports.getAllProducts = async (req, res, next) => {
  try {
    // Build query
    const queryObj = { ...req.query };
    const excludedFields = ['page', 'sort', 'limit', 'fields'];
    excludedFields.forEach(el => delete queryObj[el]);

    // Advanced filtering
    let queryStr = JSON.stringify(queryObj);
    queryStr = queryStr.replace(/\b(gte|gt|lte|lt)\b/g, match => `$${match}`);

    const filter = JSON.parse(queryStr);
    let query = Product.find(filter);

    // Sorting
    if (req.query.sort) {
      const sortBy = req.query.sort.split(',').join(' ');
      query = query.sort(sortBy);
    } else {
      query = query.sort('-createdAt');
    }

    // Field limiting
    if (req.query.fields) {
      const fields = req.query.fields.split(',').join(' ');
      query = query.select(fields);
    } else {
      query = query.select('-__v');
    }

    // Pagination
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 100;
    const skip = (page - 1) * limit;

    query = query.skip(skip).limit(limit);

    // Only count when a caller explicitly requests a page.
    const [products, total] = await Promise.all([
      query,
      req.query.page ? Product.countDocuments(filter) : undefined
    ]);
    const pagination = total === undefined ? undefined : {
      page, limit, total, totalPages: Math.ceil(total / limit)
    };

    // If user is logged in, check which products are in their wishlist
    if (req.user) {
      const userWishlist = await Wishlist.find({ user: req.user._id });
      const wishlistedProductIds = userWishlist.map(item => item.product.toString());

      // Add isWishlisted field to each product
      const productsWithWishlist = products.map(product => {
        const productObj = product.toObject();
        productObj.isWishlisted = wishlistedProductIds.includes(product._id.toString());
        return productObj;
      });

      return res.status(200).json({
        status: 'success',
        results: productsWithWishlist.length,
        pagination,
        data: {
          products: productsWithWishlist
        }
      });
    }

    res.status(200).json({
      status: 'success',
      results: products.length,
      pagination,
      data: {
        products
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Get products by category
exports.getProductsByCategory = async (req, res, next) => {
  try {
    const { categoryName } = req.params;

    const products = await Product.find({ categoryName });

    // If user is logged in, check which products are in their wishlist
    if (req.user) {
      const userWishlist = await Wishlist.find({ user: req.user._id });
      const wishlistedProductIds = userWishlist.map(item => item.product.toString());

      // Add isWishlisted field to each product
      const productsWithWishlist = products.map(product => {
        const productObj = product.toObject();
        productObj.isWishlisted = wishlistedProductIds.includes(product._id.toString());
        return productObj;
      });

      return res.status(200).json({
        status: 'success',
        results: productsWithWishlist.length,
        data: {
          products: productsWithWishlist
        }
      });
    }

    res.status(200).json({
      status: 'success',
      results: products.length,
      data: {
        products
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Get products on sale
exports.getOnSaleProducts = async (req, res, next) => {
  try {
    // Sort by highest discount first
    const products = await Product.find({ discount: { $gt: 0 } }).sort('-discount');

    // If user is logged in, check which products are in their wishlist
    if (req.user) {
      const userWishlist = await Wishlist.find({ user: req.user._id });
      const wishlistedProductIds = userWishlist.map(item => item.product.toString());

      // Add isWishlisted field to each product
      const productsWithWishlist = products.map(product => {
        const productObj = product.toObject();
        productObj.isWishlisted = wishlistedProductIds.includes(product._id.toString());
        return productObj;
      });

      return res.status(200).json({
        status: 'success',
        results: productsWithWishlist.length,
        data: {
          products: productsWithWishlist
        }
      });
    }

    res.status(200).json({
      status: 'success',
      results: products.length,
      data: {
        products
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};


// Get best seller products (products with bestSeller: true)
exports.getBestSellerProducts = async (req, res, next) => {
  try {
    // Only products with bestSeller: true
    const products = await Product.find({ bestSeller: true }).sort('-createdAt').limit(20);

    // If user is logged in, check which products are in their wishlist
    if (req.user) {
      const userWishlist = await Wishlist.find({ user: req.user._id });
      const wishlistedProductIds = userWishlist.map(item => item.product.toString());

      // Add isWishlisted field to each product
      const productsWithWishlist = products.map(product => {
        const productObj = product.toObject();
        productObj.isWishlisted = wishlistedProductIds.includes(product._id.toString());
        return productObj;
      });

      return res.status(200).json({
        status: 'success',
        results: productsWithWishlist.length,
        data: {
          products: productsWithWishlist
        }
      });
    }

    res.status(200).json({
      status: 'success',
      results: products.length,
      data: {
        products
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Get top product showcase products
exports.getTopProductProducts = async (req, res, next) => {
  try {
    const products = await Product.find({ topProduct: true }).sort('-createdAt').limit(20);

    // Add isWishlisted if user is logged in
    if (req.user) {
      const userWishlist = await Wishlist.find({ user: req.user._id });
      const wishlistedProductIds = userWishlist.map(item => item.product.toString());
      const productsWithWishlist = products.map(product => {
        const productObj = product.toObject();
        productObj.isWishlisted = wishlistedProductIds.includes(product._id.toString());
        return productObj;
      });
      return res.status(200).json({
        status: 'success',
        results: productsWithWishlist.length,
        data: { products: productsWithWishlist }
      });
    }
    res.status(200).json({
      status: 'success',
      results: products.length,
      data: { products }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

exports.getTopRatedProducts = exports.getTopProductProducts;

// Get a single product
exports.getProduct = async (req, res, next) => {
  try {
    const product = await Product.findById(req.params.id);

    if (!product) {
      return next(new AppError('No product found with that ID', 404));
    }

    // Get reviews for this product
    const reviews = await require('../models/reviewModel').find({ product: product._id })
      .populate('user', 'name')
      .sort('-createdAt')
      .limit(10);

    // If user is logged in, check if product is in their wishlist
    if (req.user) {
      const wishlistItem = await Wishlist.findOne({
        user: req.user._id,
        product: product._id
      });

      const productObj = await attachPriceBreakdowns(product.toObject());
      productObj.isWishlisted = !!wishlistItem;
      productObj.reviews = reviews;

      return res.status(200).json({
        status: 'success',
        data: {
          product: productObj
        }
      });
    }

    const productObj = await attachPriceBreakdowns(product.toObject());
    productObj.reviews = reviews;

    res.status(200).json({
      status: 'success',
      data: {
        product: productObj
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Update a product
exports.updateProduct = async (req, res, next) => {
  try {
    const currentProduct = await Product.findById(req.params.id);

    if (!currentProduct) {
      return next(new AppError('No product found with that ID', 404));
    }

    const payload = buildProductPayload(req.body, currentProduct);
    if (payload.pricingEnabled) calculateProductPrice(payload, await MetalPricing.findOne({ key: 'default' }) || { metals: [], goldLabour: {}, platinumLabour: {} });
    const product = await Product.findByIdAndUpdate(req.params.id, payload, {
      new: true,
      runValidators: true
    });

    res.status(200).json({
      status: 'success',
      data: {
        product
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Delete a product
exports.deleteProduct = async (req, res, next) => {
  try {
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return next(new AppError('No product found with that ID', 404));
    }

    // Also delete any wishlist entries for this product
    await Wishlist.deleteMany({ product: req.params.id });

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Add product to wishlist
exports.addToWishlist = async (req, res, next) => {
  try {
    const { productId } = req.body;

    // Check if product exists
    const product = await Product.findById(productId);
    if (!product) {
      return next(new AppError('No product found with that ID', 404));
    }

    // Check if already in wishlist
    const existingWishlistItem = await Wishlist.findOne({
      user: req.user._id,
      product: productId
    });

    if (existingWishlistItem) {
      return next(new AppError('Product already in wishlist', 400));
    }

    // Add to wishlist
    const wishlistItem = await Wishlist.create({
      user: req.user._id,
      product: productId
    });

    res.status(201).json({
      status: 'success',
      data: {
        wishlistItem
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Get user's wishlist
exports.getWishlist = async (req, res, next) => {
  try {
    const wishlist = await Wishlist.find({ user: req.user._id }).populate('product');

    res.status(200).json({
      status: 'success',
      results: wishlist.length,
      data: {
        wishlist
      }
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};

// Remove from wishlist
exports.removeFromWishlist = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const wishlistItem = await Wishlist.findOneAndDelete({
      user: req.user._id,
      product: productId
    });

    if (!wishlistItem) {
      return next(new AppError('Product not found in wishlist', 404));
    }

    res.status(204).json({
      status: 'success',
      data: null
    });
  } catch (error) {
    next(new AppError(error.message, 400));
  }
};
