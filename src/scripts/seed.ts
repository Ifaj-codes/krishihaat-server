import { initAuth } from '../config/auth.js';
import { connectDB } from '../config/db.js';
import { BatchModel } from '../modules/batch/batch.model.js';
import { CropModel } from '../modules/crop/crop.model.js';
import { OrderModel } from '../modules/order/order.model.js';
import { PaymentModel } from '../modules/payment/payment.model.js';
import { UserModel } from '../modules/user/user.model.js';

const SEED_USERS = [
  {
    name: 'Arifuzzaman Rahman',
    email: 'admin@krishihaat.com',
    password: 'Password123',
    role: 'admin' as const,
    phone: '01711000001',
    district: 'Dhaka',
    address: 'House 14, Road 7, Dhanmondi, Dhaka',
    farmName: '',
    isVerified: true,
    image:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Kamrul Hasan',
    email: 'operator1@krishihaat.com',
    password: 'Password123',
    role: 'operator' as const,
    phone: '01712000002',
    district: 'Rajshahi',
    address: 'Bagha Agro Hub, Charghat Road, Rajshahi',
    farmName: 'Barind Mango Growers',
    isVerified: true,
    image:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Shafiqul Islam',
    email: 'operator2@krishihaat.com',
    password: 'Password123',
    role: 'operator' as const,
    phone: '01813000003',
    district: 'Satkhira',
    address: 'Munshiganj Bazar Ghat, Shyamnagar, Satkhira',
    farmName: 'Sundarbans Harvest Co-op',
    isVerified: true,
    image:
      'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Mizanur Chowdhury',
    email: 'operator.pending@krishihaat.com',
    password: 'Password123',
    role: 'operator' as const,
    phone: '01914000004',
    district: 'Pabna',
    address: 'Ishwardi Agro Cooperative, Pabna',
    farmName: 'Padma Char Farmers',
    isVerified: false,
    image:
      'https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=400&q=80',
  },
  {
    name: 'Nusrat Jahan',
    email: 'buyer@krishihaat.com',
    password: 'Password123',
    role: 'user' as const,
    phone: '01615000005',
    district: 'Dhaka',
    address: 'Flat 5B, Block C, Bashundhara R/A, Dhaka',
    farmName: '',
    isVerified: false,
    image:
      'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
  },
];

const SEED_CROPS = [
  {
    name: 'Himsagar Mango',
    category: 'Fruit' as const,
    image:
      'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=900&q=80',
    season: 'May to July',
    description:
      'GI-tagged fiberless Rajshahi & Chapainawabganj mango loved for its rich honey aroma and sweetness.',
    isActive: true,
  },
  {
    name: 'Dinajpur Lichu',
    category: 'Fruit' as const,
    image:
      'https://images.unsplash.com/photo-1591287083773-9a52ba8184a4?auto=format&fit=crop&w=900&q=80',
    season: 'May to June',
    description:
      'Juicy Madraji & Bedana lychees picked at dawn from Dinajpur orchards and packed in bamboo baskets.',
    isActive: true,
  },
  {
    name: 'Chinigura Aromatic Rice',
    category: 'Rice & Grain' as const,
    image:
      'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=80',
    season: 'December to February',
    description:
      'Short-grain fragrant polao rice milled cleanly from Naogaon and Dinajpur Aman paddy harvests.',
    isActive: true,
  },
  {
    name: 'Sundarbans Raw Honey',
    category: 'Honey & Dairy' as const,
    image:
      'https://plus.unsplash.com/premium_photo-1664273586932-ab870d61f7e9?auto=format&fit=crop&w=900&q=80',
    season: 'March to May',
    description:
      'Unfiltered Khalisha flower honey harvested by licensed Mowals along the Sundarbans mangrove creeks.',
    isActive: true,
  },
  {
    name: 'Bogra Red Potato',
    category: 'Vegetable' as const,
    image:
      'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=80',
    season: 'January to March',
    description:
      'Firm, soil-cured Lal Pakri & Cardinal potatoes grown in sandy-loam fields across Bogura.',
    isActive: true,
  },
  {
    name: 'Haor Boal & Rui Fish',
    category: 'Fish' as const,
    image:
      'https://plus.unsplash.com/premium_photo-1675727575394-f0e0af0d4f96?auto=format&fit=crop&w=900&q=80',
    season: 'November to February',
    description:
      'Wild-caught freshwater river and haor fish iced immediately at landing ghats in Sunamganj.',
    isActive: true,
  },
  {
    name: 'Sylhet Shatkora & Chili',
    category: 'Spice' as const,
    image:
      'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=900&q=80',
    season: 'Year-round',
    description:
      'Sun-dried farm spices, turmeric, and aromatic Sylheti citrus grown without synthetic dyes.',
    isActive: true,
  },
  {
    name: 'Pabna Winter Tomato',
    category: 'Vegetable' as const,
    image:
      'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80',
    season: 'December to March',
    description:
      'Vine-ripened winter field tomatoes harvested at peak sweetness along the Padma river basin.',
    isActive: true,
  },
  {
    name: 'Khejur Patali Gur',
    category: 'Honey & Dairy' as const,
    image:
      'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=900&q=80',
    season: 'December to February',
    description:
      'Slow-boiled pure date palm jaggery from Jessore Gachhis with zero refined sugar added.',
    isActive: true,
  },
  {
    name: 'Katari Bhog Rice',
    category: 'Rice & Grain' as const,
    image:
      'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=900&q=80',
    season: 'December to March',
    description:
      'Traditional slender aromatic Dinajpur rice aged naturally for fluffy biriyani and khichuri.',
    isActive: true,
  },
];

async function seed() {
  const { db, client, mongoose } = await connectDB();
  const auth = initAuth(db, client);

  console.log('Seeding users...');
  for (const u of SEED_USERS) {
    const existing = await UserModel.findOne({ email: u.email.toLowerCase() });
    if (!existing) {
      await auth.api.signUpEmail({
        body: {
          name: u.name,
          email: u.email,
          password: u.password,
          role: u.role === 'operator' ? 'operator' : 'user',
          phone: u.phone,
          district: u.district,
          address: u.address,
          farmName: u.farmName,
          image: u.image,
        },
      });
    }

    await UserModel.updateOne(
      { email: u.email.toLowerCase() },
      {
        $set: {
          name: u.name,
          role: u.role,
          phone: u.phone,
          district: u.district,
          address: u.address,
          farmName: u.farmName,
          isVerified: u.isVerified,
          image: u.image,
        },
      }
    );
  }

  console.log('Seeding crops...');
  for (const crop of SEED_CROPS) {
    await CropModel.findOneAndUpdate(
      { name: crop.name },
      { $setOnInsert: crop },
      { upsert: true, returnDocument: 'after' }
    );
  }

  const crops = await CropModel.find().lean();
  const cropMap = new Map(crops.map((c) => [c.name, c]));

  const existingBatchCount = await BatchModel.countDocuments();
  if (existingBatchCount === 0) {
    console.log('Seeding harvest batches...');
    const op1 = SEED_USERS[1];
    const op2 = SEED_USERS[2];

    const daysFromNow = (days: number) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    const batchSeeds = [
      {
        cropName: 'Himsagar Mango',
        title: 'Rajshahi Bagha Tree-Ripened Himsagar Mango',
        description:
          'Carbide-free, naturally ripened Himsagar mangoes picked straight from our 40-year-old Bagha orchard and packed in cushioned 5-layer cartons.',
        image:
          'https://images.unsplash.com/photo-1553279768-865429fa0078?auto=format&fit=crop&w=900&q=80',
        district: 'Rajshahi',
        harvestDate: daysFromNow(14),
        totalKg: 1500,
        availableKg: 1120,
        pricePerKg: 135,
        minOrderKg: 5,
        deliveryCharge: 120,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Dinajpur Lichu',
        title: 'Dinajpur Birol Bedana Lichu Early Pick',
        description:
          'Sweet, plump Bedana lychees harvested before sunrise to preserve crispness, shipped with moist leaves directly from Birol.',
        image:
          'https://images.unsplash.com/photo-1591287083773-9a52ba8184a4?auto=format&fit=crop&w=900&q=80',
        district: 'Dinajpur',
        harvestDate: daysFromNow(10),
        totalKg: 800,
        availableKg: 640,
        pricePerKg: 210,
        minOrderKg: 3,
        deliveryCharge: 150,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Chinigura Aromatic Rice',
        title: 'Naogaon Aged Chinigura Polao Rice (New Milling)',
        description:
          'Single-origin aromatic Chinigura rice stone-cleaned and sealed in breathable jute-lined sacks for weekend feasts.',
        image:
          'https://images.unsplash.com/photo-1586201375761-83865001e31c?auto=format&fit=crop&w=900&q=80',
        district: 'Naogaon',
        harvestDate: daysFromNow(8),
        totalKg: 2000,
        availableKg: 1650,
        pricePerKg: 145,
        minOrderKg: 5,
        deliveryCharge: 100,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Sundarbans Raw Honey',
        title: 'Satkhira Khalisha Raw Mangrove Honey',
        description:
          'Pure unheated Khalisha blossom honey collected by certified Shyamnagar Mowal groups and bottled in food-grade glass.',
        image:
          'https://plus.unsplash.com/premium_photo-1664273586932-ab870d61f7e9?auto=format&fit=crop&w=900&q=80',
        district: 'Satkhira',
        harvestDate: daysFromNow(12),
        totalKg: 400,
        availableKg: 285,
        pricePerKg: 950,
        minOrderKg: 1,
        deliveryCharge: 110,
        status: 'open' as const,
        op: op2,
      },
      {
        cropName: 'Bogra Red Potato',
        title: 'Bogura Shibganj Fresh Lal Pakri Potato',
        description:
          'Earthy, creamy-textured Lal Pakri potatoes dug fresh from sandy fields with minimal soil moisture for long kitchen shelf life.',
        image:
          'https://images.unsplash.com/photo-1518977676601-b53f82aba655?auto=format&fit=crop&w=900&q=80',
        district: 'Bogura',
        harvestDate: daysFromNow(6),
        totalKg: 2500,
        availableKg: 1900,
        pricePerKg: 58,
        minOrderKg: 10,
        deliveryCharge: 130,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Haor Boal & Rui Fish',
        title: 'Sunamganj Tanguar Haor Wild Rui Batch',
        description:
          'Freshly caught Tanguar Haor Rui fish packed in insulated ice boxes within 2 hours of landing for zero-ammonia freshness.',
        image:
          'https://plus.unsplash.com/premium_photo-1675727575394-f0e0af0d4f96?auto=format&fit=crop&w=900&q=80',
        district: 'Sunamganj',
        harvestDate: daysFromNow(5),
        totalKg: 600,
        availableKg: 420,
        pricePerKg: 460,
        minOrderKg: 3,
        deliveryCharge: 180,
        status: 'open' as const,
        op: op2,
      },
      {
        cropName: 'Sylhet Shatkora & Chili',
        title: 'Jaintiapur Sun-Dried Turmeric & Shatkora Pack',
        description:
          'Aromatic highland turmeric roots paired with sun-cured chili and fresh Shatkora harvested by Sylhet smallholder farms.',
        image:
          'https://images.unsplash.com/photo-1588252303782-cb80119abd6d?auto=format&fit=crop&w=900&q=80',
        district: 'Sylhet',
        harvestDate: daysFromNow(9),
        totalKg: 500,
        availableKg: 390,
        pricePerKg: 280,
        minOrderKg: 2,
        deliveryCharge: 120,
        status: 'open' as const,
        op: op2,
      },
      {
        cropName: 'Khejur Patali Gur',
        title: 'Jessore Monirampur Pure Khejur Patali Gur',
        description:
          'Artisanal winter date palm patali gur boiled in clay pans over paddy husk fire with authentic smoky caramel notes.',
        image:
          'https://images.unsplash.com/photo-1558642452-9d2a7deb7f62?auto=format&fit=crop&w=900&q=80',
        district: 'Jashore',
        harvestDate: daysFromNow(7),
        totalKg: 700,
        availableKg: 510,
        pricePerKg: 340,
        minOrderKg: 2,
        deliveryCharge: 110,
        status: 'open' as const,
        op: op2,
      },
      {
        cropName: 'Pabna Winter Tomato',
        title: 'Pabna Ishwardi Vine-Ripened Field Tomato',
        description:
          'Juicy, thick-walled winter tomatoes picked red on the vine and packed in ventilated plastic crates.',
        image:
          'https://images.unsplash.com/photo-1592924357228-91a4daadcfea?auto=format&fit=crop&w=900&q=80',
        district: 'Pabna',
        harvestDate: daysFromNow(11),
        totalKg: 900,
        availableKg: 780,
        pricePerKg: 65,
        minOrderKg: 5,
        deliveryCharge: 100,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Katari Bhog Rice',
        title: 'Dinajpur Chirirbandar Premium Katari Bhog (Sold Out Lot)',
        description:
          'First-lot Katari Bhog harvest from Chirirbandar farmers, fully pre-booked by Dhaka households.',
        image:
          'https://images.unsplash.com/photo-1536304993881-ff6e9eefa2a6?auto=format&fit=crop&w=900&q=80',
        district: 'Dinajpur',
        harvestDate: daysFromNow(15),
        totalKg: 500,
        availableKg: 0,
        pricePerKg: 155,
        minOrderKg: 5,
        deliveryCharge: 100,
        status: 'open' as const,
        op: op1,
      },
      {
        cropName: 'Himsagar Mango',
        title: 'Chapainawabganj Kansat Early Mango Lot (Dispatched)',
        description:
          'Harvested and dispatched via overnight agro-truck from Kansat fruit depot to Dhaka distribution points.',
        image:
          'https://images.unsplash.com/photo-1601493700631-2b16ec4b4716?auto=format&fit=crop&w=900&q=80',
        district: 'Chapainawabganj',
        harvestDate: daysFromNow(3),
        totalKg: 600,
        availableKg: 120,
        pricePerKg: 140,
        minOrderKg: 5,
        deliveryCharge: 120,
        status: 'dispatched' as const,
        op: op1,
      },
      {
        cropName: 'Sundarbans Raw Honey',
        title: 'Satkhira First-Bloom Goran Honey (Delivered)',
        description:
          'Spring Goran mangrove nectar harvest delivered directly to early pre-order households in Dhaka and Chattogram.',
        image:
          'https://images.unsplash.com/photo-1471943311424-646960669fbc?auto=format&fit=crop&w=900&q=80',
        district: 'Satkhira',
        harvestDate: daysFromNow(-2),
        totalKg: 300,
        availableKg: 40,
        pricePerKg: 920,
        minOrderKg: 1,
        deliveryCharge: 100,
        status: 'delivered' as const,
        op: op2,
        avgRating: 4.9,
        reviewCount: 2,
      },
    ];

    const createdBatches = [];
    for (const b of batchSeeds) {
      const crop = cropMap.get(b.cropName);
      if (!crop) continue;
      const doc = await BatchModel.create({
        cropId: crop._id,
        cropName: crop.name,
        category: crop.category,
        title: b.title,
        description: b.description,
        image: b.image,
        district: b.district,
        harvestDate: b.harvestDate,
        totalKg: b.totalKg,
        availableKg: b.availableKg,
        pricePerKg: b.pricePerKg,
        minOrderKg: b.minOrderKg,
        deliveryCharge: b.deliveryCharge,
        status: b.status,
        operatorName: b.op.name,
        operatorEmail: b.op.email,
        farmName: b.op.farmName,
        avgRating: b.avgRating ?? 0,
        reviewCount: b.reviewCount ?? 0,
      });
      createdBatches.push(doc);
    }

    console.log('Seeding sample orders & payments...');
    const buyer = SEED_USERS[4];
    const openMango = createdBatches[0];
    const soldOutRice = createdBatches[9];
    const dispatchedMango = createdBatches[10];
    const deliveredHoney = createdBatches[11];

    const seedOrders = [
      {
        batch: openMango,
        quantityKg: 10,
        status: 'confirmed' as const,
        paymentStatus: 'paid' as const,
        tranId: 'KH-SEED-1001',
        cardType: 'bKash-BKash',
      },
      {
        batch: soldOutRice,
        quantityKg: 15,
        status: 'confirmed' as const,
        paymentStatus: 'paid' as const,
        tranId: 'KH-SEED-1002',
        cardType: 'NAGAD-Nagad',
      },
      {
        batch: dispatchedMango,
        quantityKg: 10,
        status: 'dispatched' as const,
        paymentStatus: 'paid' as const,
        tranId: 'KH-SEED-1003',
        cardType: 'VISA-Dutch Bangla',
      },
      {
        batch: deliveredHoney,
        quantityKg: 3,
        status: 'delivered' as const,
        paymentStatus: 'paid' as const,
        tranId: 'KH-SEED-1004',
        cardType: 'bKash-BKash',
        rating: 5,
        review:
          'Authentic wild aroma and thick consistency. Arrived sealed with zero leakage!',
        reviewedAt: new Date(),
      },
      {
        batch: deliveredHoney,
        quantityKg: 2,
        status: 'delivered' as const,
        paymentStatus: 'paid' as const,
        tranId: 'KH-SEED-1005',
        cardType: 'MASTERCARD-BRAC',
        rating: 5,
        review: 'Best raw Sundarbans honey I have ordered online.',
        reviewedAt: new Date(),
      },
    ];

    for (const item of seedOrders) {
      if (!item.batch) continue;
      const totalAmount =
        item.quantityKg * item.batch.pricePerKg + item.batch.deliveryCharge;
      const order = await OrderModel.create({
        batchId: item.batch._id,
        batchTitle: item.batch.title,
        cropName: item.batch.cropName,
        image: item.batch.image,
        harvestDate: item.batch.harvestDate,
        operatorEmail: item.batch.operatorEmail,
        farmName: item.batch.farmName,
        buyerName: buyer.name,
        buyerEmail: buyer.email,
        buyerPhone: buyer.phone,
        deliveryAddress: buyer.address,
        deliveryDistrict: buyer.district,
        quantityKg: item.quantityKg,
        pricePerKg: item.batch.pricePerKg,
        deliveryCharge: item.batch.deliveryCharge,
        totalAmount,
        status: item.status,
        paymentStatus: item.paymentStatus,
        tranId: item.tranId,
        rating: item.rating,
        review: item.review,
        reviewedAt: item.reviewedAt,
      });

      await PaymentModel.create({
        orderId: order._id,
        batchId: item.batch._id,
        tranId: item.tranId,
        valId: `VAL-${item.tranId}`,
        amount: totalAmount,
        currency: 'BDT',
        status: 'VALID',
        cardType: item.cardType,
        buyerEmail: buyer.email,
        operatorEmail: item.batch.operatorEmail,
        cropName: item.batch.cropName,
      });
    }
  }

  console.log('KrishiHaat seed completed successfully!');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
