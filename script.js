// RETAILPILOT AI - MVP v0.1
// Toutes les données sont fictives.

const retailers = ["Fnac-Darty", "Boulanger", "Amazon FR", "Cdiscount"];

const products = [
  { id: "P01", name: "NovaPrint M420", category: "Impression", price: 179, base: 35, trend: -0.025 },
  { id: "P02", name: "NovaPrint M620", category: "Impression", price: 249, base: 23, trend: 0.018 },
  { id: "P03", name: "NovaPrint L220", category: "Impression", price: 119, base: 48, trend: -0.012 },
  { id: "P04", name: "NovaScan S500", category: "Scanner", price: 299, base: 17, trend: 0.025 },
  { id: "P05", name: "NovaLabel Q100", category: "Étiquetage", price: 89, base: 54, trend: 0.01 },
  { id: "P06", name: "NovaPrint Pro 800", category: "Impression", price: 399, base: 13, trend: -0.035 },
  { id: "P07", name: "NovaScan S200", category: "Scanner", price: 149, base: 28, trend: 0.012 },
  { id: "P08", name: "NovaLabel Q300", category: "Étiquetage", price: 159, base: 32, trend: -0.018 }
];

const retailerFactors = {
  "Fnac-Darty": 1.1,
  "Boulanger": 0.85,
  "Amazon FR": 1.45,
  "Cdiscount": 0.65
};

const euro = value => new Intl.NumberFormat("fr-FR", {
  style: "currency", currency: "EUR", maximumFractionDigits: 0
}).format(value);

const number = value => new Intl.NumberFormat("fr-FR").format(value);

const pct = value => `${value >= 0 ? "+" : ""}${value.toFixed(1)} %`;

function generateData() {
  const rows = [];

  products.forEach((product, pi) => {
    retailers.forEach((retailer, ri) => {
      for (let week = 1; week <= 12; week++) {
        const seasonality = 1 + 0.12 * Math.sin(week * 0.8 + pi);
        const variation = 1 + 0.06 * Math.sin(week * 2.1 + ri + pi);
        const trendFactor = Math.max(0.2, 1 + product.trend * (week - 1));
        const units = Math.max(0, Math.round(
          product.base * retailerFactors[retailer] *
          seasonality * variation * trendFactor
        ));

        const priceFactor = 1 + 0.035 * Math.sin(week + ri * 2 + pi);
        const price = Math.round(product.price * priceFactor * 100) / 100;

        rows.push({
          productId: product.id,
          product: product.name,
          category: product.category,
          retailer,
          week,
          units,
          price,
          revenue: units * price
        });
      }
    });
  });

  return rows;
}

const demoData = generateData();
let allData = [...demoData];

// STOCKS SYNTHÉTIQUES - Instantané à fin S12

const stockData = [];

products.forEach((product, pi) => {
  retailers.forEach((retailer, ri) => {
    const factor = retailerFactors[retailer];

    // Simulation reproductible de niveaux de stock différents.
    const coverageFactor = 1.2 + ((pi * 3 + ri * 5) % 11);

    const stock = Math.round(
      product.base * factor * coverageFactor
    );

    stockData.push({
      productId: product.id,
      retailer,
      stock
    });
  });
});

function selectedData() {
  const retailer = document.getElementById("retailerFilter").value;
  const period = Number(document.getElementById("periodFilter").value);
  const firstWeek = 13 - period;

  return allData.filter(row =>
    row.week >= firstWeek &&
    (retailer === "all" || row.retailer === retailer)
  );
}

function sum(rows, key) {
  return rows.reduce((total, row) => total + row[key], 0);
}

function groupBy(rows, key) {
  const groups = {};
  rows.forEach(row => {
    const value = row[key];
    if (!groups[value]) groups[value] = [];
    groups[value].push(row);
  });
  return groups;
}

function evolution(rows, period) {
  const firstWeek = 13 - period;
  const midpoint = firstWeek + period / 2;
  const previous = sum(rows.filter(r => r.week < midpoint), "units");
  const current = sum(rows.filter(r => r.week >= midpoint), "units");
  return previous ? (current / previous - 1) * 100 : 0;
}

function getAlerts(rows, period) {
  const groups = groupBy(rows, "productId");

  return Object.entries(groups)
    .map(([id, data]) => ({
      id,
      product: data[0].product,
      change: evolution(data, period),
      units: sum(data, "units")
    }))
    .filter(item => item.change <= -8 && item.units >= 20)
    .sort((a, b) => a.change - b.change);
}

function renderKpis(rows, period) {
  const revenue = sum(rows, "revenue");
  const units = sum(rows, "units");
  const alerts = getAlerts(rows, period);

  const firstWeek = 13 - period;
  const midpoint = firstWeek + period / 2;

  const previousRows = rows.filter(row => row.week < midpoint);
  const currentRows = rows.filter(row => row.week >= midpoint);

  const previousRevenue = sum(previousRows, "revenue");
  const currentRevenue = sum(currentRows, "revenue");

  const previousUnits = sum(previousRows, "units");
  const currentUnits = sum(currentRows, "units");

  const revenueChange = previousRevenue > 0
    ? (currentRevenue / previousRevenue - 1) * 100
    : null;

  const unitsChange = previousUnits > 0
    ? (currentUnits / previousUnits - 1) * 100
    : null;

  document.getElementById("kpiRevenue").textContent = euro(revenue);
  document.getElementById("kpiUnits").textContent = number(units);
  document.getElementById("kpiPrice").textContent =
    units > 0 ? euro(revenue / units) : "N/A";

  document.getElementById("kpiAlerts").textContent = alerts.length;

  document.getElementById("kpiRevenueDetail").textContent =
    `Sur ${period} semaines`;

  document.getElementById("kpiUnitsDetail").textContent =
    `Sur ${period} semaines`;

  function updateBadge(id, change) {
    const badge = document.getElementById(id);

    if (change === null) {
      badge.textContent = "N/A";
      badge.className = "kpi-badge neutral";
      return;
    }

    badge.textContent = pct(change);
    badge.className = change >= 0
      ? "kpi-badge positive-badge"
      : "kpi-badge negative-badge";
  }

  updateBadge("kpiRevenueBadge", revenueChange);
  updateBadge("kpiUnitsBadge", unitsChange);
}

function renderSalesChart(rows, period) {
  const weeks = Array.from({ length: period }, (_, i) => 13 - period + i);
  const values = weeks.map(week =>
    sum(rows.filter(row => row.week === week), "revenue")
  );

  const width = 720, height = 250;
  const left = 52, right = 15, top = 20, bottom = 35;
  const plotWidth = width - left - right;
  const plotHeight = height - top - bottom;
  const max = Math.max(...values, 1) * 1.15;

  const points = values.map((value, index) => {
    const x = left + index * plotWidth / Math.max(weeks.length - 1, 1);
    const y = top + plotHeight - value / max * plotHeight;
    return { x, y, value };
  });

  const line = points.map((p, i) =>
    `${i === 0 ? "M" : "L"} ${p.x} ${p.y}`
  ).join(" ");

  const area = `${line} L ${points.at(-1).x} ${top + plotHeight}
    L ${points[0].x} ${top + plotHeight} Z`;

  const grid = Array.from({ length: 5 }, (_, i) => {
    const y = top + i * plotHeight / 4;
    const label = euro(max * (1 - i / 4));
    return `
      <line x1="${left}" y1="${y}" x2="${width-right}" y2="${y}"
        stroke="#383A40" />
      <text x="${left-8}" y="${y+4}" text-anchor="end"
        font-size="10" fill="#A1A1AA">${label}</text>`;
  }).join("");

  const labels = weeks.map((week, i) => `
    <text x="${points[i].x}" y="${height-8}" text-anchor="middle"
      font-size="10" fill="#A1A1AA">S${week}</text>
  `).join("");

  document.getElementById("salesChart").innerHTML = `
    <svg viewBox="0 0 ${width} ${height}" role="img"
      aria-label="Évolution hebdomadaire du chiffre d'affaires">
      <defs>
        <linearGradient id="areaGradient" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#38BDF8" stop-opacity=".20"/>
          <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      ${grid}
      <path d="${area}" fill="url(#areaGradient)"/>
      <path d="${line}" fill="none" stroke="#38BDF8"
        stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
      ${points.map(p => `<circle cx="${p.x}" cy="${p.y}" r="3"
        fill="#38BDF8"><title>${euro(p.value)}</title></circle>`).join("")}
      ${labels}
    </svg>`;
}

function renderRetailers(rows) {
  const groups = groupBy(rows, "retailer");

  const colors = [
    "#38BDF8",
    "#FACC15",
    "#4ADE80",
    "#71717A"
  ];

  const totals = retailers.map((retailer, index) => ({
    retailer,
    revenue: sum(groups[retailer] || [], "revenue"),
    color: colors[index]
  }));

  const totalRevenue = totals.reduce(
    (total, item) => total + item.revenue, 0
  );

  if (totalRevenue <= 0) {
    document.getElementById("retailerChart").innerHTML =
      "<p>Aucune donnée disponible.</p>";
    return;
  }

  let currentPercent = 0;

  const segments = totals.map(item => {
    const start = currentPercent;
    const percentage = item.revenue / totalRevenue * 100;
    currentPercent += percentage;

    return `${item.color} ${start}% ${currentPercent}%`;
  });

  const gradient = `conic-gradient(${segments.join(", ")})`;

  const legend = totals.map(item => {
    const percentage = item.revenue / totalRevenue * 100;

    return `
      <div class="donut-legend-item">
        <div class="donut-legend-name">
          <span class="donut-dot"
            style="background:${item.color}"></span>
          <span>${item.retailer}</span>
        </div>
        <strong>${percentage.toFixed(1)} %</strong>
      </div>
    `;
  }).join("");

  document.getElementById("retailerChart").innerHTML = `
    <div class="donut-visual" style="background:${gradient}">
      <div class="donut-center">
        <strong>${euro(totalRevenue)}</strong>
        <span>CA sell-out</span>
      </div>
    </div>

    <div class="donut-legend">
      ${legend}
    </div>
  `;
}

function renderProducts(rows, period) {
  const groups = groupBy(rows, "productId");

  const items = Object.values(groups).map(data => {
    const units = sum(data, "units");
    const revenue = sum(data, "revenue");

    return {
      product: data[0].product,
      category: data[0].category,
      units,
      revenue,
      price: units ? revenue / units : 0,
      change: evolution(data, period)
    };
  }).sort((a, b) => b.revenue - a.revenue);

  document.getElementById("productTable").innerHTML = items.map(item => `
    <tr>
      <td>${item.product}</td>
      <td>${item.category}</td>
      <td>${number(item.units)}</td>
      <td>${euro(item.revenue)}</td>
      <td>${euro(item.price)}</td>
      <td class="${item.change >= 0 ? "positive" : "negative"}">
        ${pct(item.change)}
      </td>
    </tr>
  `).join("");
}

function render() {
  const rows = selectedData();
  const period = Number(document.getElementById("periodFilter").value);

  renderKpis(rows, period);
  renderSalesChart(rows, period);
  renderRetailers(rows);
  renderProducts(rows, period);
  renderPriceIntelligence(rows, period);
  renderStockIntelligence(rows, period);
  renderOpportunities(rows, period);
  renderTopOpportunity(rows, period);
}

// BENCHMARK PRIX CENTRALISÉ - v1.1

function getPriceBenchmark(productId, period) {
  const firstWeek = 13 - period;

  // Toujours utiliser tous les distributeurs pour le benchmark.
  const marketRows = allData.filter(row =>
    row.productId === productId &&
    row.week >= firstWeek &&
    row.week <= 12
  );

  const marketUnits = sum(marketRows, "units");
  const marketRevenue = sum(marketRows, "revenue");

  if (marketUnits <= 0) {
    return {
      price: null,
      units: 0,
      retailerCount: 0
    };
  }

  const activeRetailers = new Set(
    marketRows
      .filter(row => row.units > 0)
      .map(row => row.retailer)
  );

  return {
    price: marketRevenue / marketUnits,
    units: marketUnits,
    retailerCount: activeRetailers.size
  };
}

// PRICE INTELLIGENCE - v0.2

function renderPriceIntelligence(rows, period) {
  const productId = document.getElementById("priceProductFilter").value;
  const selectedRetailer = document.getElementById("retailerFilter").value;

  const benchmark = getPriceBenchmark(productId, period);
  const marketPrice = benchmark.price;

  const productRows = rows.filter(row =>
    row.productId === productId
  );

  const groups = groupBy(productRows, "retailer");

  const results = retailers
    .filter(retailer =>
      selectedRetailer === "all" || retailer === selectedRetailer
    )
    .map(retailer => {
      const data = groups[retailer] || [];
      const units = sum(data, "units");
      const revenue = sum(data, "revenue");

      const price = units > 0 ? revenue / units : null;

      const gap = price !== null && marketPrice !== null
        ? (price / marketPrice - 1) * 100
        : null;

      return {
        retailer,
        units,
        price,
        gap,
        change: units > 0 ? evolution(data, period) : null
      };
    });

  const validPrices = results
    .map(item => item.price)
    .filter(price => price !== null);

  const minPrice = validPrices.length
    ? Math.min(...validPrices)
    : null;

  const maxPrice = validPrices.length
    ? Math.max(...validPrices)
    : null;

  const spread = minPrice !== null && minPrice > 0
    ? (maxPrice / minPrice - 1) * 100
    : null;

  const formatPrice = value =>
    value === null ? "N/A" : euro(value);

  const formatGap = value =>
    value === null ? "N/A" : pct(value);

  document.getElementById("priceSummary").innerHTML = `
    <div class="price-stat">
      <span>PRIX MOYEN MARCHÉ</span>
      <strong>${formatPrice(marketPrice)}</strong>
    </div>

    <div class="price-stat">
      <span>ÉCART MAXIMUM ENTRE ENSEIGNES AFFICHÉES</span>
      <strong>${formatGap(spread)}</strong>
    </div>

    <div class="price-stat">
      <span>DISTRIBUTEURS DU BENCHMARK</span>
      <strong>${benchmark.retailerCount}</strong>
    </div>
  `;

  document.getElementById("priceTable").innerHTML = results
    .sort((a, b) =>
      (b.gap ?? -Infinity) - (a.gap ?? -Infinity)
    )
    .map(item => {
      let status = ["Données insuffisantes", "status-neutral"];

      if (item.gap !== null) {
        if (item.gap > 5) {
          status = ["Prix supérieur au marché", "status-high"];
        } else if (item.gap < -5) {
          status = ["Prix inférieur au marché", "status-low"];
        } else {
          status = ["Aligné au marché", "status-neutral"];
        }
      }

      return `
        <tr>
          <td>${item.retailer}</td>
          <td>${formatPrice(item.price)}</td>
          <td class="${item.gap !== null && item.gap > 0
            ? "negative" : "positive"}">
            ${formatGap(item.gap)}
          </td>
          <td>${number(item.units)}</td>
          <td class="${item.change !== null && item.change < 0
            ? "negative" : "positive"}">
            ${formatGap(item.change)}
          </td>
          <td>
            <span class="status-badge ${status[1]}">
              ${status[0]}
            </span>
          </td>
        </tr>
      `;
    }).join("");
}

// STOCK INTELLIGENCE - v0.3

function renderStockIntelligence(rows, period) {
  const productId = document.getElementById("stockProductFilter").value;
  const retailerFilter = document.getElementById("retailerFilter").value;

  const results = retailers
    .filter(retailer =>
      retailerFilter === "all" || retailer === retailerFilter
    )
    .map(retailer => {
      const sales = rows.filter(row =>
        row.productId === productId &&
        row.retailer === retailer
      );

      const stockRecord = stockData.find(item =>
        item.productId === productId &&
        item.retailer === retailer
      );

      const stock = stockRecord ? stockRecord.stock : 0;
      const units = sum(sales, "units");
      const weeklySales = units / period;
      const coverage = weeklySales > 0 ? stock / weeklySales : null;

      let status = "Stock équilibré";
      let statusClass = "status-neutral";

      if (weeklySales === 0) {
        status = "Sans ventes";
        statusClass = "status-high";
      } else if (coverage < 2) {
        status = "Risque de rupture";
        statusClass = "status-high";
      } else if (coverage > 8) {
        status = "Risque de surstock";
        statusClass = "status-high";
      }

      return {
        retailer,
        stock,
        weeklySales,
        coverage,
        status,
        statusClass
      };
    });

  const totalStock = results.reduce((total, item) => total + item.stock, 0);
  const totalWeeklySales = results.reduce(
    (total, item) => total + item.weeklySales, 0
  );

  const overallCoverage = totalWeeklySales > 0
    ? totalStock / totalWeeklySales
    : null;

  const risks = results.filter(item =>
    item.status !== "Stock équilibré"
  ).length;

  document.getElementById("stockSummary").innerHTML = `
    <div class="price-stat">
      <span>STOCK TOTAL</span>
      <strong>${number(totalStock)}</strong>
    </div>
    <div class="price-stat">
      <span>COUVERTURE GLOBALE</span>
      <strong>${overallCoverage === null
        ? "N/A"
        : overallCoverage.toFixed(1) + " sem."}</strong>
    </div>
    <div class="price-stat">
      <span>ALERTES STOCK</span>
      <strong>${risks}</strong>
    </div>
  `;

  document.getElementById("stockTable").innerHTML = results.map(item => `
    <tr>
      <td>${item.retailer}</td>
      <td>${number(item.stock)}</td>
      <td>${item.weeklySales.toFixed(1)}</td>
      <td>${item.coverage === null
        ? "N/A"
        : item.coverage.toFixed(1) + " sem."}</td>
      <td>
        <span class="status-badge ${item.statusClass}">
          ${item.status}
        </span>
      </td>
    </tr>
  `).join("");
}

// OPPORTUNITY ENGINE - v0.4
// Moteur de règles métier explicables.
// Données exclusivement synthétiques.

function calculateOpportunityEngine(rows, period) {
  const selectedRetailer = document.getElementById("retailerFilter").value;

  // BENCHMARK PRIX COMMUN - v1.1
  const opportunities = [];

  products.forEach(product => {

    // Même benchmark que Price Intelligence
    const benchmark = getPriceBenchmark(product.id, period);
    const marketPrice = benchmark.price;

    // CA total du produit sur tous les distributeurs
    const productMarketRows = allData.filter(row =>
      row.productId === product.id &&
      row.week >= 13 - period
    );

    const marketRevenue = sum(productMarketRows, "revenue");

    retailers.forEach(retailer => {
      if (selectedRetailer !== "all" && selectedRetailer !== retailer) {
        return;
      }

      const sales = rows.filter(row =>
        row.productId === product.id &&
        row.retailer === retailer
      );

      if (!sales.length) return;

      const units = sum(sales, "units");
      const revenue = sum(sales, "revenue");
      const averagePrice = units > 0 ? revenue / units : 0;

    const priceGap = marketPrice !== null && averagePrice > 0
  ? (averagePrice / marketPrice - 1) * 100
  : 0;

      const salesChange = evolution(sales, period);

      const stockRecord = stockData.find(item =>
        item.productId === product.id &&
        item.retailer === retailer
      );

      const stock = stockRecord ? stockRecord.stock : 0;
      const weeklySales = units / period;
      const coverage = weeklySales > 0
        ? stock / weeklySales
        : null;

      // SCORE VENTES : maximum 35 points.
      const salesScore = salesChange < -10
        ? Math.min(35, Math.abs(salesChange) * 1.5)
        : 0;

      // SCORE PRIX : maximum 25 points.
      // On pénalise uniquement un prix supérieur au marché.
      const priceScore = priceGap > 5
        ? Math.min(25, priceGap * 2)
        : 0;

      // SCORE STOCK : maximum 30 points.
      let stockScore = 0;

      if (coverage !== null) {
        if (coverage < 2) {
          stockScore = 30;
        } else if (coverage > 8) {
          stockScore = Math.min(30, (coverage - 8) * 5);
        }
      }

      // IMPORTANCE COMMERCIALE : maximum 10 points.
      const businessScore = marketRevenue > 0
        ? Math.min(10, revenue / marketRevenue * 20)
        : 0;

      const score = Math.round(
        salesScore + priceScore + stockScore + businessScore
      );

      let recommendation = "";
      let title = "";

      if (coverage !== null && coverage < 2 && salesChange >= 0) {
        title = "Sécuriser le réapprovisionnement";
        recommendation =
          "La couverture de stock est faible alors que les ventes " +
          "restent dynamiques. Vérifier les prévisions et anticiper " +
          "un éventuel réapprovisionnement avec le distributeur.";
      } else if (
        salesChange < -10 &&
        priceGap > 5 &&
        coverage !== null &&
        coverage > 8
      ) {
        title = "Étudier une activation commerciale";
        recommendation =
          "Les volumes diminuent, le prix est supérieur à la " +
          "moyenne observée et la couverture de stock est élevée. " +
          "Analyser les conditions commerciales et simuler " +
          "une activation avant toute décision.";
      } else if (
        salesChange < -10 &&
        coverage !== null &&
        coverage > 8
      ) {
        title = "Investiguer le ralentissement des ventes";
        recommendation =
          "La baisse des volumes s'accompagne d'une couverture " +
          "de stock élevée. Vérifier la visibilité du produit, " +
          "la concurrence et les activations récentes.";
      } else if (priceGap > 5 && salesChange < -10) {
        title = "Analyser le positionnement prix";
        recommendation =
          "Le prix moyen observé est supérieur au marché et " +
          "les volumes diminuent. Vérifier les prix réellement " +
          "pratiqués et les facteurs de demande avant d'agir.";
      } else if (coverage !== null && coverage < 2) {
        title = "Surveiller le risque de rupture";
        recommendation =
          "La couverture de stock est inférieure à deux semaines. " +
          "Vérifier les commandes et la disponibilité à venir.";
      } else if (salesChange < -10) {
        title = "Analyser la baisse des ventes";
        recommendation =
          "Les volumes sont en recul. Examiner les facteurs " +
          "de saisonnalité, de distribution et de concurrence.";
      } else {
        title = "Surveillance commerciale";
        recommendation =
          "Aucune combinaison critique détectée. " +
          "Maintenir le suivi des performances.";
      }

      opportunities.push({
        productId: product.id,
        product: product.name,
        retailer,
        score,
        salesChange,
        priceGap,
        coverage,
        revenue,
        title,
        recommendation
      });
    });
  });

  return opportunities.sort((a, b) => b.score - a.score);
}

function renderOpportunities(rows, period) {
  const opportunities = calculateOpportunityEngine(rows, period);

  const high = opportunities.filter(item => item.score >= 70).length;
  const medium = opportunities.filter(item =>
    item.score >= 40 && item.score < 70
  ).length;

  const low = opportunities.filter(item => item.score < 40).length;

  document.getElementById("engineSummary").innerHTML = `
    <div class="engine-stat">
      <span>PRIORITÉ ÉLEVÉE</span>
      <strong>${high}</strong>
    </div>
    <div class="engine-stat">
      <span>PRIORITÉ MODÉRÉE</span>
      <strong>${medium}</strong>
    </div>
    <div class="engine-stat">
      <span>PRIORITÉ FAIBLE</span>
      <strong>${low}</strong>
    </div>
  `;

  const filter = document.getElementById("priorityFilter").value;

  const filtered = opportunities.filter(item => {
    if (filter === "high") return item.score >= 70;
    if (filter === "medium") return item.score >= 40 && item.score < 70;
    if (filter === "low") return item.score < 40;
    return true;
  });

  document.getElementById("opportunityList").innerHTML =
    filtered.length ? filtered.map(item => {
      const priorityClass = item.score >= 70
        ? "score-high"
        : item.score >= 40
        ? "score-medium"
        : "score-low";

      return `
        <article class="engine-card">
          <div class="engine-card-top">
            <div>
              <h4>${item.product}</h4>
              <span class="retailer-name">${item.retailer}</span>
            </div>
            <div class="score-badge ${priorityClass}">
              ${item.score}/100
            </div>
          </div>

          <div class="engine-metrics">
            <div class="engine-metric">
              ÉVOLUTION VENTES
              <strong class="${item.salesChange >= 0 ? "positive" : "negative"}">
                ${pct(item.salesChange)}
              </strong>
            </div>
            <div class="engine-metric">
              ÉCART PRIX
              <strong>${pct(item.priceGap)}</strong>
            </div>
            <div class="engine-metric">
              COUVERTURE STOCK
              <strong>${item.coverage === null
                ? "N/A"
                : item.coverage.toFixed(1) + " sem."}</strong>
            </div>
            <div class="engine-metric">
              CA SELL-OUT
              <strong>${euro(item.revenue)}</strong>
            </div>
          </div>

          <div class="engine-recommendation">
            <strong>${item.title}</strong>
            <p>${item.recommendation}</p>
          </div>

          <button type="button"
          class="simulate-action"
          data-product="${item.productId}"
          data-retailer="${item.retailer}">
          ◉ Simuler une action
          </button>

        </article>
      `;
    }).join("")
    : `<p style="color:#8290a5;font-size:13px">
         Aucune opportunité pour ce niveau de priorité.
       </p>`;
}

// FINANCIAL SIMULATION ENGINE - v1.2
// Modèle économique simplifié pour fabricant.
// Les données et hypothèses sont fictives.

function runScenarioSimulation() {
  const productId = document.getElementById("simProduct").value;
  const retailer = document.getElementById("simRetailer").value;
  const period = Number(document.getElementById("periodFilter").value);

  const readNumber = id => {
    const raw = document.getElementById(id).value.trim();
    return raw === "" ? NaN : Number(raw);
  };

  const discount = readNumber("simDiscount");
  const elasticity = readNumber("simElasticity");
  const manufacturerRevenue = readNumber("simManufacturerRevenue");
  const unitCost = readNumber("simCost");
  const funding = readNumber("simFunding");
  const vat = readNumber("simVat");

  const error = document.getElementById("simError");
  error.textContent = "";

  if (
    ![discount, elasticity, manufacturerRevenue, unitCost, funding, vat]
      .every(Number.isFinite) ||
    discount < 0 || discount > 90 ||
    elasticity < -10 || elasticity > 0 ||
    manufacturerRevenue <= 0 ||
    unitCost < 0 ||
    funding < 0 || funding > 100 ||
    vat < 0 || vat > 30
  ) {
    error.textContent =
      "Certains paramètres sont invalides. Vérifie les valeurs saisies.";
    return;
  }

  const rows = allData.filter(row =>
    row.productId === productId &&
    row.retailer === retailer &&
    row.week >= 13 - period
  );

  const baselineUnits = sum(rows, "units");
  const baselineSellOut = sum(rows, "revenue");

  if (baselineUnits <= 0) {
    error.textContent = "Aucune vente disponible pour cette sélection.";
    return;
  }

  const baselineConsumerPrice = baselineSellOut / baselineUnits;
  const simulatedConsumerPrice =
    baselineConsumerPrice * (1 - discount / 100);

  // Modèle d'élasticité linéaire.
  const volumeMultiplier = Math.max(
    0,
    1 + elasticity * (-discount / 100)
  );

  const simulatedUnits = baselineUnits * volumeMultiplier;
  const simulatedSellOut = simulatedUnits * simulatedConsumerPrice;

  // Conversion de la baisse consommateur TTC en HT.
  const consumerDiscountHT =
    (baselineConsumerPrice - simulatedConsumerPrice) / (1 + vat / 100);

  // Participation du fabricant à la remise HT.
  const manufacturerFundingPerUnit =
    consumerDiscountHT * (funding / 100);

  const totalFunding =
    simulatedUnits * manufacturerFundingPerUnit;

  // Marge contributive simplifiée du fabricant.
  const baselineContributionPerUnit =
    manufacturerRevenue - unitCost;

  const simulatedContributionPerUnit =
    manufacturerRevenue - unitCost - manufacturerFundingPerUnit;

  const baselineContribution =
    baselineUnits * baselineContributionPerUnit;

  const simulatedContribution =
    simulatedUnits * simulatedContributionPerUnit;

  const contributionDelta =
    simulatedContribution - baselineContribution;

  // Volume nécessaire pour préserver la contribution initiale.
  const breakEvenUnits = simulatedContributionPerUnit > 0
    ? Math.ceil(
        Math.max(0, baselineContribution) / simulatedContributionPerUnit
      )
    : null;

  const breakEvenGrowth = breakEvenUnits !== null
    ? (breakEvenUnits / baselineUnits - 1) * 100
    : null;

  const formatMoney = value => new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 2
  }).format(value);

  document.getElementById("simulatorKpis").innerHTML = `
    <div class="sim-kpi">
      <span>PRIX CONSOMMATEUR TTC SIMULÉ</span>
      <strong>${formatMoney(simulatedConsumerPrice)}</strong>
      <small>Initial : ${formatMoney(baselineConsumerPrice)}</small>
    </div>

    <div class="sim-kpi">
      <span>VOLUMES SIMULÉS</span>
      <strong>${number(Math.round(simulatedUnits))}</strong>
      <small>${pct((volumeMultiplier - 1) * 100)} vs initial</small>
    </div>

    <div class="sim-kpi">
      <span>CA SELL-OUT TTC SIMULÉ</span>
      <strong>${euro(simulatedSellOut)}</strong>
      <small>Initial : ${euro(baselineSellOut)}</small>
    </div>

    <div class="sim-kpi">
      <span>FINANCEMENT FABRICANT ESTIMÉ</span>
      <strong>${euro(totalFunding)}</strong>
      <small>${formatMoney(manufacturerFundingPerUnit)} par unité</small>
    </div>

    <div class="sim-kpi">
      <span>CONTRIBUTION FABRICANT SIMULÉE</span>
      <strong class="${contributionDelta >= 0 ? "positive" : "negative"}">
        ${euro(simulatedContribution)}
      </strong>
      <small>Écart : ${euro(contributionDelta)}</small>
    </div>

    <div class="sim-kpi">
      <span>VOLUME DE RENTABILITÉ</span>
      <strong>${breakEvenUnits === null
        ? "Non atteignable"
        : number(breakEvenUnits) + " unités"}</strong>
      <small>${breakEvenGrowth === null
        ? "Contribution unitaire non positive"
        : pct(breakEvenGrowth) + " de volume requis"}</small>
    </div>
  `;

  let conclusion = "";

  if (simulatedContributionPerUnit <= 0) {
    conclusion =
      "Attention : la contribution unitaire simulée est nulle ou négative. " +
      "Une hausse des volumes ne permet pas de restaurer la contribution initiale positive.";
  } else if (contributionDelta >= 0) {
    conclusion =
      "Selon les hypothèses retenues, le scénario préserve ou améliore " +
      "la contribution totale du fabricant.";
  } else {
    conclusion =
      "Selon les hypothèses retenues, le scénario réduit la contribution " +
      "totale du fabricant. Une hausse de volume plus importante serait nécessaire.";
  }

  document.getElementById("simulationInsight").innerHTML = `
    <div class="sim-insight">
      <strong>Analyse financière du scénario</strong>
      <p>${conclusion}</p>
      <p>
        Élasticité : ${elasticity} · TVA : ${vat} % ·
        Financement fabricant : ${funding} % de la baisse HT.
      </p>
      <p>
        Hypothèses simplifiées : revenu fabricant HT constant avant
        financement, coût unitaire constant et absence d'effets
        additionnels liés aux accords commerciaux.
      </p>
    </div>
  `;
}

document.getElementById("opportunityList").addEventListener("click", event => {
  const button = event.target.closest(".simulate-action");
  if (!button) return;

  const productId = button.dataset.product;
  const retailer = button.dataset.retailer;

  document.getElementById("simProduct").value = productId;
  document.getElementById("simRetailer").value = retailer;

  runScenarioSimulation();
    navigateToModule("scenario-simulator");
});

// AI BUSINESS ADVISOR - v0.7
// Assistant déterministe : aucune API externe.

function advisorContext() {
  const rows = selectedData();
  const period = Number(document.getElementById("periodFilter").value);

  return {
    rows,
    period,
    opportunities: calculateOpportunityEngine(rows, period)
  };
}

function normalizeQuestion(text) {
  return text.toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[’']/g, " ")
    .trim();
}

function formatAdvisorList(items, formatter) {
  if (!items.length) {
    return "<p>Aucun résultat correspondant aux critères sélectionnés.</p>";
  }

  return `<ul>${items.slice(0, 5).map(formatter).join("")}</ul>`;
}

function generateAdvisorAnswer(question) {
  const q = normalizeQuestion(question);
  const { rows, period, opportunities } = advisorContext();

  if (q.includes("opportunit") || q.includes("priorit")) {
    const top = opportunities.filter(item => item.score >= 40);

    return `
      <p>Voici les opportunités commerciales les plus importantes
      sur les ${period} dernières semaines :</p>
      ${formatAdvisorList(top, item => `
        <li>
          <strong>${item.product} · ${item.retailer}</strong><br>
          Score : ${item.score}/100.<br>
          ${item.title}
        </li>
      `)}
      <p>Les scores sont indicatifs et reposent sur des règles métier.</p>
    `;
  }

  if (
    q.includes("diffic") ||
    q.includes("baisse") ||
    q.includes("vente")
  ) {
    const declining = opportunities
      .filter(item => item.salesChange < -5)
      .sort((a, b) => a.salesChange - b.salesChange);

    return `
      <p>Voici les références présentant les plus fortes
      baisses de volumes :</p>
      ${formatAdvisorList(declining, item => `
        <li>
          <strong>${item.product} · ${item.retailer}</strong><br>
          Évolution : ${pct(item.salesChange)}
        </li>
      `)}
      <p>Les variations comparent les deux moitiés
      de la période sélectionnée.</p>
    `;
  }

  if (q.includes("rupture") || q.includes("disponib")) {
    const risks = opportunities
      .filter(item => item.coverage !== null && item.coverage < 2)
      .sort((a, b) => a.coverage - b.coverage);

    return `
      <p>Voici les risques de rupture détectés :</p>
      ${formatAdvisorList(risks, item => `
        <li>
          <strong>${item.product} · ${item.retailer}</strong><br>
          Couverture : ${item.coverage.toFixed(1)} semaine(s)
        </li>
      `)}
    `;
  }

  if (q.includes("surstock") || q.includes("stock eleve")) {
    const risks = opportunities
      .filter(item => item.coverage !== null && item.coverage > 8)
      .sort((a, b) => b.coverage - a.coverage);

    return `
      <p>Voici les références présentant une couverture élevée :</p>
      ${formatAdvisorList(risks, item => `
        <li>
          <strong>${item.product} · ${item.retailer}</strong><br>
          Couverture : ${item.coverage.toFixed(1)} semaines
        </li>
      `)}
    `;
  }

  if (
    q.includes("prix") ||
    q.includes("cher") ||
    q.includes("tarif")
  ) {
    const expensive = opportunities
      .filter(item => item.priceGap > 5)
      .sort((a, b) => b.priceGap - a.priceGap);

    return `
      <p>Voici les écarts de prix positifs les plus importants
      par rapport au benchmark :</p>
      ${formatAdvisorList(expensive, item => `
        <li>
          <strong>${item.product} · ${item.retailer}</strong><br>
          Écart : ${pct(item.priceGap)}
        </li>
      `)}
      <p>Le benchmark est calculé à partir des prix moyens
      pondérés par les volumes dans les données fictives.</p>
    `;
  }

  return `
    <p>Je ne peux pas encore interpréter cette question.</p>
    <p>Je peux actuellement analyser :</p>
    <ul>
      <li>Les opportunités prioritaires</li>
      <li>Les baisses de ventes</li>
      <li>Les risques de rupture</li>
      <li>Les surstocks</li>
      <li>Les écarts de prix</li>
    </ul>
    <p>Essayez de reformuler votre demande autour de ces sujets.</p>
  `;
}

function addAdvisorMessage(role, content, isHtml = false) {
  const container = document.getElementById("advisorMessages");
  const message = document.createElement("div");

  message.className = `advisor-message ${role}`;

  if (isHtml) {
    // HTML généré uniquement par nos propres templates.
    message.innerHTML = content;
  } else {
    const paragraph = document.createElement("p");
    paragraph.textContent = content;
    message.appendChild(paragraph);
  }

  container.appendChild(message);
  container.scrollTop = container.scrollHeight;
}

function askAdvisor(question) {
  if (!question.trim()) return;

  addAdvisorMessage("user", question);

  const answer = generateAdvisorAnswer(question);
  addAdvisorMessage("assistant", answer, true);
}

// NAVIGATION SAAS - VERSION CORRIGÉE

const moduleGroups = {
  dashboard: ["dashboard-kpis", "dashboard-charts", "dashboard-opportunity"],
  performance: ["performance"],
  "price-intelligence": ["price-intelligence"],
  "stock-intelligence": ["stock-intelligence"],
  "scenario-simulator": ["scenario-simulator"],
  opportunities: ["opportunities"],
  "ai-advisor": ["ai-advisor"],
  "data-import": ["data-import"],
};

const moduleTitles = {
  dashboard: "Executive Dashboard",
  performance: "Retail Performance",
  "price-intelligence": "Price Intelligence",
  "stock-intelligence": "Stock Intelligence",
  "scenario-simulator": "Scenario Simulator",
  opportunities: "Opportunity Engine",
  "ai-advisor": "AI Business Advisor",
  "data-import": "Data Import Center",
};

function navigateToModule(moduleId) {
  const selectedModules = moduleGroups[moduleId] || moduleGroups.dashboard;

  const allModules = [
    "dashboard-kpis",
    "dashboard-charts",
    "dashboard-opportunity",
    "performance",
    "price-intelligence",
    "stock-intelligence",
    "scenario-simulator",
    "opportunities",
    "ai-advisor",
    "data-import",
  ];

  allModules.forEach(id => {
    const element = document.getElementById(id);

    if (element) {
      element.classList.toggle(
        "module-hidden",
        !selectedModules.includes(id)
      );
    }
  });

  document.querySelectorAll("#mainNavigation .nav-item")
    .forEach(link => {
      const isActive = link.getAttribute("href") === "#" + moduleId;

      link.classList.toggle("active", isActive);

      if (isActive) {
        link.setAttribute("aria-current", "page");
      } else {
        link.removeAttribute("aria-current");
      }
    });
document.getElementById("dashboard").textContent =
    moduleTitles[moduleId] || "Executive Dashboard";

  window.scrollTo({ top: 0, behavior: "instant" });
}

// DATA IMPORT CENTER - v1.3

let pendingImport = null;

const csvColumns = [
  "productId", "product", "category",
  "retailer", "week", "units", "price", "revenue"
];

function downloadCsvTemplate() {
  const header = csvColumns.join(",");
  const example = [
    "P01", "NovaPrint M420", "Impression",
    "Boulanger", "12", "35", "179.90", "6296.50"
  ].join(",");

  const csv = "\uFEFF" + header + "\n" + example;

  const blob = new Blob([csv], {
    type: "text/csv;charset=utf-8;"
  });

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = "retailpilot_template.csv";
  link.click();

  URL.revokeObjectURL(url);
}

function parseCsv(text) {
  const lines = text.replace(/^\uFEFF/, "")
    .trim()
    .split(/\r?\n/)
    .filter(Boolean);

  if (lines.length < 2) {
    throw new Error("Le fichier CSV est vide ou incomplet.");
  }

  const separator = lines[0].includes(";") ? ";" : ",";
  const headers = lines[0].split(separator).map(v => v.trim());

  for (const column of csvColumns) {
    if (!headers.includes(column)) {
      throw new Error("Colonne manquante : " + column);
    }
  }

  return lines.slice(1).map((line, index) => {
    const values = line.split(separator).map(v => v.trim());
    const raw = {};

    headers.forEach((header, i) => {
      raw[header] = values[i];
    });

    const row = {
      productId: raw.productId,
      product: raw.product,
      category: raw.category,
      retailer: raw.retailer,
      week: Number(raw.week),
      units: Number(raw.units),
      price: Number(raw.price),
      revenue: Number(raw.revenue)
    };

    if (
      !products.some(p => p.id === row.productId) ||
      !retailers.includes(row.retailer) ||
      !Number.isInteger(row.week) ||
      row.week < 1 || row.week > 12 ||
      !Number.isInteger(row.units) ||
      row.units < 0 ||
      !Number.isFinite(row.price) ||
      row.price < 0 ||
      !Number.isFinite(row.revenue) ||
      row.revenue < 0
    ) {
      throw new Error(
        "Donnée invalide à la ligne " + (index + 2)
      );
    }

    return row;
  });
}

function previewCsv(rows) {
  const preview = rows.slice(0, 5);

  document.getElementById("importPreview").innerHTML = `
    <table>
      <thead>
        <tr>${csvColumns.map(c => `<th>${c}</th>`).join("")}</tr>
      </thead>
      <tbody>
        ${preview.map(row => `
          <tr>
            ${csvColumns.map(c => `<td>${row[c]}</td>`).join("")}
          </tr>
        `).join("")}
      </tbody>
    </table>
  `;
}

function handleCsvFile(file) {
  pendingImport = null;
  document.getElementById("confirmImport").disabled = true;

  if (!file) return;

  const reader = new FileReader();

  reader.onload = () => {
    try {
      const rows = parseCsv(reader.result);

      pendingImport = rows;
      previewCsv(rows);

      document.getElementById("importStatus").textContent =
        `${rows.length} lignes valides. Import prêt à être confirmé.`;

      document.getElementById("confirmImport").disabled = false;
    } catch (error) {
      document.getElementById("importStatus").textContent =
        "Erreur : " + error.message;

      document.getElementById("importPreview").innerHTML = "";
    }
  };

  reader.readAsText(file, "UTF-8");
}

function confirmCsvImport() {
  if (!pendingImport) return;

  allData = [...pendingImport];

  document.getElementById("importStatus").textContent =
    `${allData.length} lignes importées. Les analyses ont été actualisées.`;

  render();
  runScenarioSimulation();
}

function resetToDemoData() {
  allData = [...demoData];
  pendingImport = null;

  document.getElementById("csvFile").value = "";
  document.getElementById("confirmImport").disabled = true;
  document.getElementById("importPreview").innerHTML = "";

  document.getElementById("importStatus").textContent =
    "Données de démonstration restaurées.";

  render();
  runScenarioSimulation();
}

function renderTopOpportunity(rows, period) {
  const opportunities = calculateOpportunityEngine(rows, period);
  const top = opportunities[0];

  const title = document.getElementById("topOpportunityTitle");
  const retailer = document.getElementById("topOpportunityRetailer");
  const metrics = document.getElementById("topOpportunityMetrics");
  const button = document.getElementById("topOpportunityButton");

  if (!top) {
    title.textContent = "Aucune opportunité disponible";
    retailer.textContent = "";
    metrics.innerHTML = "";
    button.disabled = true;
    return;
  }

  button.disabled = false;

  title.textContent = top.product;
  retailer.textContent = top.retailer;

  metrics.innerHTML = `
    <div class="top-metric">
      <span>ÉVOLUTION VENTES</span>
      <strong class="${top.salesChange >= 0 ? "positive" : "negative"}">
        ${pct(top.salesChange)}
      </strong>
    </div>

    <div class="top-metric">
      <span>ÉCART PRIX</span>
      <strong>${pct(top.priceGap)}</strong>
    </div>

    <div class="top-metric">
      <span>COUVERTURE STOCK</span>
      <strong>${top.coverage === null
        ? "N/A"
        : top.coverage.toFixed(1) + " sem."}</strong>
    </div>

    <div class="top-metric">
      <span>SCORE</span>
      <strong>${top.score}/100</strong>
    </div>
  `;

  button.onclick = () => {
    document.getElementById("simProduct").value = top.productId;
    document.getElementById("simRetailer").value = top.retailer;

    runScenarioSimulation();
    navigateToModule("scenario-simulator");
  };
}

function initialize() {
  const filter = document.getElementById("retailerFilter");
  const productFilter = document.getElementById("priceProductFilter");
  const stockProductFilter = document.getElementById("stockProductFilter");
  
  retailers.forEach(retailer => {
    const option = document.createElement("option");
    option.value = retailer;
    option.textContent = retailer;
    filter.appendChild(option);
  });

  products.forEach(product => {
    const option = document.createElement("option");
    option.value = product.id;
    option.textContent = product.name;
    productFilter.appendChild(option);
  });

products.forEach(product => {
  const option = document.createElement("option");
  option.value = product.id;
  option.textContent = product.name;
  stockProductFilter.appendChild(option);
});

stockProductFilter.addEventListener("change", render);

  filter.addEventListener("change", render);
  productFilter.addEventListener("change", render);
  document.getElementById("periodFilter").addEventListener("change", render);
  document.getElementById("priorityFilter").addEventListener("change", render);

const simProduct = document.getElementById("simProduct");
const simRetailer = document.getElementById("simRetailer");

products.forEach(product => {
  const option = document.createElement("option");
  option.value = product.id;
  option.textContent = product.name;
  simProduct.appendChild(option);
});

retailers.forEach(retailer => {
  const option = document.createElement("option");
  option.value = retailer;
  option.textContent = retailer;
  simRetailer.appendChild(option);
});

document.getElementById("runSimulation")
  .addEventListener("click", runScenarioSimulation);

document.getElementById("periodFilter")
  .addEventListener("change", runScenarioSimulation);

// Initialisation AI Business Advisor

document.getElementById("advisorForm")
  .addEventListener("submit", event => {
    event.preventDefault();

    const input = document.getElementById("advisorQuestion");
    const question = input.value.trim();

    if (!question) return;

    askAdvisor(question);
    input.value = "";
  });

document.querySelectorAll(".advisor-question")
  .forEach(button => {
    button.addEventListener("click", () => {
      askAdvisor(button.dataset.question);
    });
  });

document.querySelectorAll("#mainNavigation .nav-item")
  .forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();

      const moduleId = link.getAttribute("href").substring(1);
      navigateToModule(moduleId);
    });
  });

// Initialisation Data Import Center

document.getElementById("downloadTemplate")
  .addEventListener("click", downloadCsvTemplate);

document.getElementById("resetDemoData")
  .addEventListener("click", resetToDemoData);

document.getElementById("csvFile")
  .addEventListener("change", event => {
    handleCsvFile(event.target.files[0]);
  });

document.getElementById("confirmImport")
  .addEventListener("click", confirmCsvImport);

  render();
}

navigateToModule("dashboard");

runScenarioSimulation();

initialize();
