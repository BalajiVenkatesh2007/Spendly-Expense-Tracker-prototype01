(function (global) {
  'use strict';

  var APP_INFO = {
    name: 'Spendly',
    fullTitle: 'Spendly - Expense Tracker',
    tagline: 'Expense Tracker',
    version: '2.0.0',
    buildDate: '2026-12-06',
    developer: 'Spendly Mobile Systems',
    supportEmail: 'support@spendly.app',
    website: 'https://spendly.app'
  };

  var EXPENSE_CATEGORIES = [
    {
      id: 'Food and dining',
      short: 'Dining',
      color: '#DDB86B',
      icon: '<path d="M4 3v7a3 3 0 0 0 6 0V3M7 3v18M15 3v18M15 3c2.5 0 4 2.2 4 5.5S17.5 14 15 14" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Transportation',
      short: 'Transit',
      color: '#64B5F6',
      icon: '<path d="M5 17h14M6 17l1.5-8.5A2 2 0 0 1 9.5 7h5a2 2 0 0 1 2 1.5L18 17M7.5 13h9M8 17v2M16 17v2" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Shopping',
      short: 'Shopping',
      color: '#E5C787',
      icon: '<path d="M6 7h12l-1 13H7L6 7zM9 7a3 3 0 0 1 6 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Education',
      short: 'Education',
      color: '#81A4CD',
      icon: '<path d="M12 4L3 8.5 12 13l9-4.5L12 4zM6 10.5V16c0 1.8 2.7 3 6 3s6-1.2 6-3v-5.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Entertainment',
      short: 'Media',
      color: '#F59E0B',
      icon: '<path d="M4 6h16v12H4zM10 9.5l5 2.5-5 2.5V9.5z" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Medical',
      short: 'Medical',
      color: '#F87171',
      icon: '<path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><rect x="3" y="3" width="18" height="18" rx="4" stroke="currentColor" stroke-width="1.7"/>'
    },
    {
      id: 'Bills',
      short: 'Bills',
      color: '#9CA3AF',
      icon: '<path d="M7 3h10v18l-2.5-1.6L12 21l-2.5-1.6L7 21V3zM9.5 8h5M9.5 12h5M9.5 16h3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Travel',
      short: 'Travel',
      color: '#34D399',
      icon: '<path d="M17.8 19.2L16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Other',
      short: 'Other',
      color: '#6B7280',
      icon: '<circle cx="6.5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="17.5" cy="12" r="1.5" fill="currentColor"/>'
    }
  ];

  var INCOME_CATEGORIES = [
    {
      id: 'Salary',
      short: 'Salary',
      color: '#34D399',
      icon: '<rect x="3" y="6" width="18" height="12" rx="2.5" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="2.5" stroke="currentColor" stroke-width="1.8"/>'
    },
    {
      id: 'Freelance',
      short: 'Freelance',
      color: '#DDB86B',
      icon: '<path d="M4 17l5-5 4 4 7-8M16 8h4v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    },
    {
      id: 'Investments',
      short: 'Yield',
      color: '#E5C787',
      icon: '<path d="M4 19h16M7 15v-4M12 15V8M17 15V5" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'
    }
  ];

  var ALL_CATEGORIES = EXPENSE_CATEGORIES.concat(INCOME_CATEGORIES);

  var PAYMENT_METHODS = [
    { id: 'UPI', label: 'UPI' },
    { id: 'Cash', label: 'Cash' },
    { id: 'Credit card', label: 'Credit card' },
    { id: 'Debit card', label: 'Debit card' },
    { id: 'Bank transfer', label: 'Bank transfer' },
    { id: 'Other', label: 'Other' }
  ];

  var CURRENCIES = [
    { code: 'INR', symbol: '₹', name: 'Indian Rupee', locale: 'en-IN', decimals: 2 },
    { code: 'USD', symbol: '$', name: 'US Dollar', locale: 'en-US', decimals: 2 },
    { code: 'EUR', symbol: '€', name: 'Euro', locale: 'de-DE', decimals: 2 },
    { code: 'GBP', symbol: '£', name: 'British Pound', locale: 'en-GB', decimals: 2 },
    { code: 'JPY', symbol: '¥', name: 'Japanese Yen', locale: 'ja-JP', decimals: 0 },
    { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', locale: 'en-CA', decimals: 2 },
    { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', locale: 'en-AU', decimals: 2 },
    { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', locale: 'en-SG', decimals: 2 },
    { code: 'CHF', symbol: 'CHF', name: 'Swiss Franc', locale: 'de-CH', decimals: 2 },
    { code: 'AED', symbol: 'AED', name: 'UAE Dirham', locale: 'en-AE', decimals: 2 }
  ];

  var AVATAR_PRESETS = [
    { id: 'initials', label: 'Monogram', bg: '#14120E', fg: '#DDB86B' },
    { id: 'emerald', label: 'Vault Shield', svg: '<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" fill="#090B0D"/><path d="M32 10L50 18.5V31.5C50 42.4 42.3 51.3 32 54.5C21.7 51.3 14 42.4 14 31.5V18.5L32 10Z" stroke="#DDB86B" stroke-width="2.5" fill="#12110E"/><path d="M22 28l9 11 12-15" stroke="#DDB86B" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></svg>' },
    { id: 'prism', label: 'Carbon Prism', svg: '<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" fill="#101216"/><polygon points="32,12 52,48 12,48" stroke="#DDB86B" stroke-width="2.5" fill="#17140E"/><circle cx="32" cy="36" r="5" fill="#DDB86B"/></svg>' },
    { id: 'orbit', label: 'Graphite Ring', svg: '<svg viewBox="0 0 64 64" fill="none"><rect width="64" height="64" fill="#0C0D10"/><circle cx="32" cy="32" r="18" stroke="#DDB86B" stroke-width="2.5" stroke-dasharray="8 4"/><circle cx="32" cy="32" r="8" fill="#DDB86B"/></svg>' }
  ];

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function toLocalDateTimeInput(date) {
    return (
      date.getFullYear() + '-' +
      pad2(date.getMonth() + 1) + '-' +
      pad2(date.getDate()) + 'T' +
      pad2(date.getHours()) + ':' +
      pad2(date.getMinutes())
    );
  }

  function toMonthKey(date) {
    return date.getFullYear() + '-' + pad2(date.getMonth() + 1);
  }

  function daysAgo(days, hour, minute) {
    var d = new Date();
    d.setDate(d.getDate() - days);
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() > Date.now()) {
      d = new Date(Date.now() - 60000);
    }
    return toLocalDateTimeInput(d);
  }

  function monthsAgo(months, day, hour, minute) {
    var d = new Date();
    d.setMonth(d.getMonth() - months);
    d.setDate(Math.min(day, 28));
    d.setHours(hour, minute, 0, 0);
    return toLocalDateTimeInput(d);
  }

  function createDefaultState() {
    var now = new Date();
    var currentMonth = toMonthKey(now);

    var sampleTransactions = [
      {
        id: 'tx_seed_1',
        type: 'income',
        title: 'Monthly Retainer — Product Advisory',
        amount: 95000,
        originalCurrency: 'INR',
        category: 'Salary',
        paymentMethod: 'Bank transfer',
        dateTime: daysAgo(5, 10, 15),
        description: 'Primary monthly consulting retainer deposited via NEFT.',
        receiptDataUrl: null,
        createdAt: daysAgo(5, 10, 15),
        updatedAt: daysAgo(5, 10, 15)
      },
      {
        id: 'tx_seed_2',
        type: 'expense',
        title: 'Third Wave Coffee & Breakfast',
        amount: 640,
        originalCurrency: 'INR',
        category: 'Food and dining',
        paymentMethod: 'UPI',
        dateTime: daysAgo(0, 9, 20),
        description: 'Morning espresso and sourdough toast with client.',
        receiptDataUrl: null,
        createdAt: daysAgo(0, 9, 20),
        updatedAt: daysAgo(0, 9, 20)
      },
      {
        id: 'tx_seed_3',
        type: 'expense',
        title: 'Metro & Airport Express Cab',
        amount: 1180,
        originalCurrency: 'INR',
        category: 'Transportation',
        paymentMethod: 'UPI',
        dateTime: daysAgo(1, 18, 45),
        description: 'Evening transit from business district.',
        receiptDataUrl: null,
        createdAt: daysAgo(1, 18, 45),
        updatedAt: daysAgo(1, 18, 45)
      },
      {
        id: 'tx_seed_4',
        type: 'expense',
        title: 'Fiber Internet & Cloud Backup',
        amount: 2499,
        originalCurrency: 'INR',
        category: 'Bills',
        paymentMethod: 'Credit card',
        dateTime: daysAgo(2, 14, 10),
        description: 'Monthly gigabit fiber broadband and encrypted storage.',
        receiptDataUrl: null,
        createdAt: daysAgo(2, 14, 10),
        updatedAt: daysAgo(2, 14, 10)
      },
      {
        id: 'tx_seed_5',
        type: 'expense',
        title: 'Whole Foods & Organic Groceries',
        amount: 4320,
        originalCurrency: 'INR',
        category: 'Food and dining',
        paymentMethod: 'Debit card',
        dateTime: daysAgo(3, 19, 30),
        description: 'Weekly pantry restock and fresh produce.',
        receiptDataUrl: null,
        createdAt: daysAgo(3, 19, 30),
        updatedAt: daysAgo(3, 19, 30)
      },
      {
        id: 'tx_seed_6',
        type: 'income',
        title: 'Design System Workshop',
        amount: 24500,
        originalCurrency: 'INR',
        category: 'Freelance',
        paymentMethod: 'Bank transfer',
        dateTime: daysAgo(4, 16, 0),
        description: 'Weekend fintech architecture workshop invoice #104.',
        receiptDataUrl: null,
        createdAt: daysAgo(4, 16, 0),
        updatedAt: daysAgo(4, 16, 0)
      },
      {
        id: 'tx_seed_7',
        type: 'expense',
        title: 'Minimalist Leather Cardholder',
        amount: 3850,
        originalCurrency: 'INR',
        category: 'Shopping',
        paymentMethod: 'Credit card',
        dateTime: daysAgo(4, 13, 15),
        description: 'Everyday carry matte black wallet.',
        receiptDataUrl: null,
        createdAt: daysAgo(4, 13, 15),
        updatedAt: daysAgo(4, 13, 15)
      },
      {
        id: 'tx_seed_8',
        type: 'expense',
        title: 'Annual Health Checkup Panel',
        amount: 3200,
        originalCurrency: 'INR',
        category: 'Medical',
        paymentMethod: 'UPI',
        dateTime: daysAgo(6, 8, 50),
        description: 'Preventive diagnostics and blood panel.',
        receiptDataUrl: null,
        createdAt: daysAgo(6, 8, 50),
        updatedAt: daysAgo(6, 8, 50)
      },
      {
        id: 'tx_seed_9',
        type: 'expense',
        title: 'Financial Modeling Course',
        amount: 2990,
        originalCurrency: 'INR',
        category: 'Education',
        paymentMethod: 'Credit card',
        dateTime: daysAgo(8, 20, 5),
        description: 'Quantitative portfolio management curriculum.',
        receiptDataUrl: null,
        createdAt: daysAgo(8, 20, 5),
        updatedAt: daysAgo(8, 20, 5)
      },
      {
        id: 'tx_seed_10',
        type: 'expense',
        title: 'IMAX Screening & Lounge',
        amount: 1450,
        originalCurrency: 'INR',
        category: 'Entertainment',
        paymentMethod: 'Debit card',
        dateTime: daysAgo(10, 21, 15),
        description: 'Weekend cinema tickets and refreshments.',
        receiptDataUrl: null,
        createdAt: daysAgo(10, 21, 15),
        updatedAt: daysAgo(10, 21, 15)
      },
      {
        id: 'tx_seed_11',
        type: 'expense',
        title: 'Boutique Hotel Deposit',
        amount: 8400,
        originalCurrency: 'INR',
        category: 'Travel',
        paymentMethod: 'Credit card',
        dateTime: monthsAgo(1, 15, 11, 40),
        description: 'Two-night retreat stay reservation.',
        receiptDataUrl: null,
        createdAt: monthsAgo(1, 15, 11, 40),
        updatedAt: monthsAgo(1, 15, 11, 40)
      },
      {
        id: 'tx_seed_12',
        type: 'income',
        title: 'Index Fund Quarterly Dividend',
        amount: 8200,
        originalCurrency: 'INR',
        category: 'Investments',
        paymentMethod: 'Bank transfer',
        dateTime: monthsAgo(1, 10, 9, 30),
        description: 'Automated equity distribution payout.',
        receiptDataUrl: null,
        createdAt: monthsAgo(1, 10, 9, 30),
        updatedAt: monthsAgo(1, 10, 9, 30)
      }
    ];

    return {
      version: 1,
      profile: {
        name: 'Aarav Mehta',
        email: 'aarav.mehta@spendly.example',
        phone: '+91 98201 44190',
        occupation: 'Product Architect',
        location: 'Bengaluru, IN',
        bio: 'Focused on high-savings discipline and intentional spending.',
        avatarType: 'initials',
        avatarPresetId: 'emerald',
        avatarDataUrl: null,
        memberSince: '2026-01-15'
      },
      preferences: {
        currency: 'INR',
        currencyMode: 'symbol', // 'symbol' | 'convert'
        theme: 'dark', // 'dark' | 'light'
        preferredPaymentMethod: 'UPI',
        hideBalance: false,
        notifications: {
          budgetWarning: true,
          budgetExceeded: true,
          weeklyDigest: true,
          txFeedback: true
        }
      },
      security: {
        pinEnabled: false,
        pinHash: null,
        webAuthnCredentialId: null
      },
      fx: {
        base: null,
        rates: null,
        updatedAt: null
      },
      transactions: sampleTransactions,
      budgets: [
        {
          id: 'budget_' + currentMonth,
          month: currentMonth,
          overallLimit: 32000,
          categoryLimits: {
            'Food and dining': 7500,
            'Transportation': 3500,
            'Shopping': 4500,
            'Bills': 4000,
            'Entertainment': 3000,
            'Medical': 3000
          },
          createdAt: now.toISOString(),
          updatedAt: now.toISOString()
        }
      ]
    };
  }

  function getCategoryMeta(categoryId) {
    for (var i = 0; i < ALL_CATEGORIES.length; i++) {
      if (ALL_CATEGORIES[i].id === categoryId) return ALL_CATEGORIES[i];
    }
    return EXPENSE_CATEGORIES[EXPENSE_CATEGORIES.length - 1];
  }

  global.VeridianConstants = {
    APP_INFO: APP_INFO,
    EXPENSE_CATEGORIES: EXPENSE_CATEGORIES,
    INCOME_CATEGORIES: INCOME_CATEGORIES,
    ALL_CATEGORIES: ALL_CATEGORIES,
    PAYMENT_METHODS: PAYMENT_METHODS,
    CURRENCIES: CURRENCIES,
    AVATAR_PRESETS: AVATAR_PRESETS,
    createDefaultState: createDefaultState,
    getCategoryMeta: getCategoryMeta,
    toLocalDateTimeInput: toLocalDateTimeInput,
    toMonthKey: toMonthKey
  };
})(window);
