import bcrypt from 'bcryptjs';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding JUSTBRB database...');

  // 1. Default commission & GST settings
  await prisma.commissionSetting.upsert({
    where: { key: 'DEFAULT' },
    create: {
      key: 'DEFAULT',
      hostCommissionBps: 1200,
      guestServiceFeeBps: 800,
      gstOnServiceFeeBps: 1800,
      accommodationGstLowBps: 1200,
      accommodationGstHighBps: 1800,
      tdsRateBps: 100,
    },
    update: {},
  });

  // 2. Admin user (parkerdays)
  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@justbrb.in').toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'ChangeMeAdmin!2026';
  const adminHash = await bcrypt.hash(adminPassword, 12);

  await prisma.user.upsert({
    where: { email: adminEmail },
    create: {
      email: adminEmail,
      passwordHash: adminHash,
      fullName: 'Parker Days Admin',
      phone: '+91 98200 00001',
      role: 'SUPER_ADMIN',
      isVerified: true,
    },
    update: {},
  });

  // 3. Demo Host & Guest
  const demoPasswordHash = await bcrypt.hash('JustbrbDemo!2026', 12);

  const hostUser = await prisma.user.upsert({
    where: { email: 'ananya.host@justbrb.in' },
    create: {
      email: 'ananya.host@justbrb.in',
      passwordHash: demoPasswordHash,
      fullName: 'Ananya Deshmukh',
      phone: '+91 98111 22334',
      role: 'HOST',
      isVerified: true,
    },
    update: {},
  });

  await prisma.hostProfile.upsert({
    where: { userId: hostUser.id },
    create: {
      userId: hostUser.id,
      displayName: 'Ananya & Co. Heritage Stays',
      bio: 'Curating warm, design-forward villas and heritage homes across Goa, Coorg, and Rajasthan.',
      city: 'Assagao',
      state: 'Goa',
      panNumber: 'ABCDE1234F',
      bankAccountName: 'Ananya Deshmukh',
      bankAccountLast4: '4821',
      bankIfsc: 'HDFC0001234',
      upiId: 'ananya@okhdfcbank',
      kycStatus: 'APPROVED',
      verifiedAt: new Date(),
    },
    update: {},
  });

  await prisma.user.upsert({
    where: { email: 'rohan.guest@justbrb.in' },
    create: {
      email: 'rohan.guest@justbrb.in',
      passwordHash: demoPasswordHash,
      fullName: 'Rohan Kapoor',
      phone: '+91 98765 43210',
      role: 'GUEST',
      isVerified: true,
    },
    update: {},
  });

  // 4. Sample Coupons
  const nextYear = new Date(Date.now() + 365 * 86_400_000);
  await prisma.coupon.upsert({
    where: { code: 'PEACH10' },
    create: {
      code: 'PEACH10',
      description: '10% off your stay (up to ₹2,500)',
      discountType: 'PERCENT',
      discountValue: 10,
      minBookingPaise: 500_000,
      maxDiscountPaise: 250_000,
      validFrom: new Date(),
      validUntil: nextYear,
      usageLimit: 500,
      isActive: true,
    },
    update: {},
  });

  await prisma.coupon.upsert({
    where: { code: 'WELCOME1000' },
    create: {
      code: 'WELCOME1000',
      description: 'Flat ₹1,000 off first JUSTBRB booking above ₹8,000',
      discountType: 'FLAT_PAISE',
      discountValue: 100_000,
      minBookingPaise: 800_000,
      maxDiscountPaise: 100_000,
      validFrom: new Date(),
      validUntil: nextYear,
      usageLimit: 1000,
      isActive: true,
    },
    update: {},
  });

  // 5. Curated Properties (INR paise)
  const propertiesData = [
    {
      slug: 'casa-amora-pastel-villa-assagao',
      title: 'Casa Amora — Sunlit Pastel Villa with Plunge Pool',
      description:
        'Tucked under swaying palms in Assagao, Casa Amora blends Portuguese-Goan arches with warm cream lime-plaster walls, a private terracotta plunge pool, and a breezy veranda for slow mornings.',
      propertyType: 'Villa',
      roomType: 'Entire Home',
      caretakerName: 'Ramesh Naik',
      caretakerPhone: '+91 98230 11223',
      checkInMethod: 'CARETAKER_HANDOVER' as const,
      wifiSpeedMbps: 150,
      societyGateInstructions: 'Private gated villa — caretaker opens main gate on arrival.',
      wifiNetworkName: 'CasaAmora_Fiber',
      wifiPassword: 'AmoraSunlit2026',
      accessPinOrInstructions: 'Main gate bell on right pillar; keybox backup code 4829.',
      applianceTips: 'Geyser switch is outside the bath; inverter automatically backs up Wi-Fi and fans.',
      weeklyDiscountPct: 10,
      monthlyDiscountPct: 22,
      city: 'Assagao',
      state: 'Goa',
      addressLine: 'Bairo Alto, Assagao, North Goa',
      pincode: '403507',
      maxGuests: 6,
      bedrooms: 3,
      beds: 3,
      bathrooms: 3,
      basePricePaise: 1250_000, // ₹12,500
      weekendPricePaise: 1500_000, // ₹15,000
      cleaningFeePaise: 150_000, // ₹1,500
      extraGuestFeePaise: 100_000, // ₹1,000
      securityDepositPaise: 500_000,
      instantBook: true,
      isFeatured: true,
      amenities: ['Private Pool', 'Inverter / Power Backup', 'RO Drinking Water', '24/7 Geyser Hot Water', 'High-speed Wi-Fi', 'Air Conditioning', 'Full Kitchen'],
      houseRules: 'No loud outdoor music after 10 PM. Pets welcome on request.',
      cancellationPolicy: 'MODERATE',
      photos: [
        'https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=1200&q=80',
      ],
    },
    {
      slug: 'misty-cardamom-cottage-coorg',
      title: 'Misty Cardamom Cottage in Coffee Estate',
      description:
        'Wake up to birdsong and estate-grown filter coffee in this timber-and-stone cottage surrounded by 18 acres of shade-grown Arabica in Madikeri.',
      propertyType: 'Cottage',
      city: 'Madikeri',
      state: 'Karnataka',
      addressLine: 'Kaloor Estate Road, Coorg',
      pincode: '571201',
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      basePricePaise: 620_000, // ₹6,200
      weekendPricePaise: 740_000, // ₹7,400
      cleaningFeePaise: 80_000,
      extraGuestFeePaise: 75_000,
      securityDepositPaise: 0,
      instantBook: true,
      isFeatured: true,
      amenities: ['Fireplace', 'High-speed Wi-Fi', 'Breakfast Included', 'Estate Walk', 'Free Parking'],
      houseRules: 'Quiet hours after 10:30 PM. Bonfire available on request.',
      cancellationPolicy: 'FLEXIBLE',
      photos: [
        'https://images.unsplash.com/photo-1510798831971-661eb04b3739?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1542718610-a1d656d1884c?auto=format&fit=crop&w=1200&q=80',
      ],
    },
    {
      slug: 'haveli-gulab-courtyard-suite-jaipur',
      title: 'Haveli Gulab — Restored Pink City Courtyard Suite',
      description:
        'Hand-painted frescoes, scalloped jharokha windows, and a private rooftop terrace overlooking Nahargarh Fort. Ideal for design lovers and slow travellers.',
      propertyType: 'Heritage Haveli',
      city: 'Jaipur',
      state: 'Rajasthan',
      addressLine: 'Civil Lines, Jaipur',
      pincode: '302006',
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      basePricePaise: 890_000, // ₹8,900
      weekendPricePaise: 1050_000,
      cleaningFeePaise: 100_000,
      extraGuestFeePaise: 90_000,
      securityDepositPaise: 300_000,
      instantBook: false, // Request to book!
      isFeatured: true,
      amenities: ['Rooftop Terrace', 'Air Conditioning', 'High-speed Wi-Fi', 'Curated Library', 'Artisan Breakfast'],
      houseRules: 'No smoking indoors. Respect heritage woodwork.',
      cancellationPolicy: 'MODERATE',
      photos: [
        'https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1590490360182-c33d57733427?auto=format&fit=crop&w=1200&q=80',
      ],
    },
    {
      slug: 'deodar-sunroom-loft-manali',
      title: 'Deodar Sunroom Loft with Himalayan Views',
      description:
        'Floor-to-ceiling cedar windows framing snow-dusted peaks, radiant floor heating, and a dedicated workspace for mountain workcations.',
      propertyType: 'Cabin',
      city: 'Manali',
      state: 'Himachal Pradesh',
      addressLine: 'Old Manali Orchard Lane',
      pincode: '175131',
      maxGuests: 3,
      bedrooms: 1,
      beds: 2,
      bathrooms: 1,
      basePricePaise: 540_000, // ₹5,400
      weekendPricePaise: 650_000,
      cleaningFeePaise: 60_000,
      extraGuestFeePaise: 60_000,
      securityDepositPaise: 0,
      instantBook: true,
      isFeatured: true,
      amenities: ['Mountain View', 'Dedicated Workspace', 'High-speed Wi-Fi', 'Heating', 'Kitchenette'],
      houseRules: 'Check-in before 8 PM recommended during winter.',
      cancellationPolicy: 'FLEXIBLE',
      photos: [
        'https://images.unsplash.com/photo-1449158743715-0a90ebb6d2d8?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1518780664697-55e3ad937233?auto=format&fit=crop&w=1200&q=80',
      ],
    },
    {
      slug: 'indiranagar-garden-terrace-loft-bengaluru',
      title: 'Indiranagar Garden Terrace Loft',
      description:
        'A sunlit designer loft in the leafy heart of Indiranagar with 300 Mbps fiber Wi-Fi, inverter power backup, and a private shaded balcony steps from Bengaluru cafes.',
      propertyType: 'Apartment',
      city: 'Bengaluru',
      state: 'Karnataka',
      addressLine: '12th Main, HAL 2nd Stage, Indiranagar',
      pincode: '560038',
      maxGuests: 3,
      bedrooms: 1,
      beds: 1,
      bathrooms: 1,
      basePricePaise: 480_000, // ₹4,800
      weekendPricePaise: 550_000,
      cleaningFeePaise: 50_000,
      extraGuestFeePaise: 50_000,
      securityDepositPaise: 0,
      instantBook: true,
      isFeatured: true,
      amenities: ['High-speed Wi-Fi', 'Power Backup/Inverter', 'Dedicated Workspace', 'Air Conditioning', 'Full Kitchen'],
      houseRules: 'Quiet hours after 11 PM. Couple-friendly.',
      cancellationPolicy: 'FLEXIBLE',
      photos: [
        'https://images.unsplash.com/photo-1502672260266-1c1ef2d93688?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1522708323590-d24dbb6b0267?auto=format&fit=crop&w=1200&q=80',
      ],
    },
    {
      slug: 'pichola-white-marble-haveli-udaipur',
      title: 'Pichola White Marble Courtyard Haveli',
      description:
        'Overlooking Lake Pichola with carved Mewari arches, rooftop sunset dining, and serene private suites crafted in Udaipur.',
      propertyType: 'Heritage Haveli',
      city: 'Udaipur',
      state: 'Rajasthan',
      addressLine: 'Lal Ghat Road, Old City, Udaipur',
      pincode: '313001',
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 2,
      basePricePaise: 960_000, // ₹9,600
      weekendPricePaise: 1120_000,
      cleaningFeePaise: 100_000,
      extraGuestFeePaise: 100_000,
      securityDepositPaise: 200_000,
      instantBook: false,
      isFeatured: true,
      amenities: ['Lake View', 'Air Conditioning', 'High-speed Wi-Fi', 'Rooftop Dining', 'Breakfast Included'],
      houseRules: 'No outside loud music. Check-in ID mandatory.',
      cancellationPolicy: 'MODERATE',
      photos: [
        'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=1200&q=80',
        'https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=1200&q=80',
      ],
    },
  ];

  for (const item of propertiesData) {
    const { photos, ...propFields } = item;
    await prisma.property.upsert({
      where: { slug: item.slug },
      create: {
        ...propFields,
        hostId: hostUser.id,
        status: 'APPROVED',
        averageRating: 4.85,
        reviewCount: 12,
        photos: {
          create: photos.map((url, idx) => ({
            url,
            sortOrder: idx,
            isCover: idx === 0,
          })),
        },
      },
      update: {},
    });
  }

  // 6. CMS Content
  await prisma.cmsContent.upsert({
    where: { slug: 'home-hero' },
    create: {
      slug: 'home-hero',
      title: 'Homepage Hero',
      section: 'HERO',
      content: {
        eyebrow: 'Curated Indian Homes & Boutique Stays',
        headline: 'Warm, sunlit stays made for unhurried living.',
        subheadline:
          'Discover verified villas, heritage havelis, and hillside cottages across India — priced transparently in INR with instant Razorpay checkout.',
      },
      isPublished: true,
    },
    update: {},
  });

  console.log('JUSTBRB seed completed.');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
