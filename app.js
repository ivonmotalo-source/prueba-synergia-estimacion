// Escribe el número internacional oficial, solo con dígitos y sin el signo +.
const WHATSAPP_BUSINESS_NUMBER = "";

const RATES_NOTICE = "Tarifas ilustrativas en MXN antes de impuestos. La propuesta final requiere validación del equipo";
const PLD_NOTICE = "Servicio sujeto a revisión y cotización por separado";
const MOVEMENT_RATES = {
  low: { label: "Hasta 100", amount: 0 },
  medium: { label: "101 a 300", amount: 1000 },
  high: { label: "Más de 300", amount: 2200 },
};

const form = document.querySelector("form");
const byId = (id) => document.getElementById(id);
const pesos = new Intl.NumberFormat("es-MX", {
  style: "currency",
  currency: "MXN",
  maximumFractionDigits: 0,
});

let lastChanged = "";

function readCount(id) {
  const field = byId(id);
  if (field.disabled || !field.validity.valid || field.value === "") return null;
  return Number.isSafeInteger(field.valueAsNumber) ? field.valueAsNumber : null;
}

function getEstimate() {
  const accounting = byId("accounting").checked;
  const tax = byId("tax").checked;
  const pld = byId("pld").checked;
  const hasMonthlyService = accounting || tax;
  const services = [
    accounting && "Contabilidad",
    tax && "Fiscal",
    pld && "PLD",
  ].filter(Boolean);
  const movements = MOVEMENT_RATES[byId("movements").value];
  const accounts = readCount("accounts");
  const platforms = form.elements.platforms.value;
  const months = readCount("months");
  const rows = [];

  if (hasMonthlyService || lastChanged === "accounting") {
    rows.push({ id: "accounting", label: "Contabilidad", amount: accounting ? 3500 : 0, selected: accounting });
  }
  if (hasMonthlyService || lastChanged === "tax") {
    rows.push({ id: "tax", label: "Fiscal", amount: tax ? 2500 : 0, selected: tax });
  }

  const monthlyRows = [
    {
      id: "movements",
      label: movements ? `Movimientos (${movements.label})` : "Movimientos",
      amount: movements?.amount ?? null,
      pending: "cargo por movimientos mensuales",
    },
    {
      id: "accounts",
      label: accounts === null ? "Cuentas bancarias" : `Cuentas bancarias (${accounts})`,
      amount: accounts === null ? null : Math.max(0, accounts - 1) * 450,
      pending: "cargo por cuentas bancarias adicionales",
    },
    {
      id: "platforms",
      label: "Ventas por plataformas",
      amount: platforms === "" ? null : platforms === "yes" ? 1200 : 0,
      pending: "cargo por ventas por plataformas",
    },
  ];
  for (const row of monthlyRows) {
    rows.push(hasMonthlyService ? row : { ...row, note: "Sin cargo mensual aplicable" });
  }

  const catchup = months === null ? null : months * 2000;
  rows.push({
    id: "months",
    label: months === null ? "Puesta al día" : `Puesta al día (${months} ${months === 1 ? "mes" : "meses"})`,
    amount: catchup,
    pending: "importe de la puesta al día",
    note: services.length ? "" : "Selecciona un servicio",
  });

  if (pld || lastChanged === "pld") {
    rows.push({ id: "pld", label: "PLD", note: pld ? "Cotización por separado" : "Sin seleccionar" });
  }
  const pending = services.length
    ? rows.filter((row) => row.amount === null && !row.note).map((row) => row.pending)
    : [];
  const monthly = rows
    .filter((row) => !row.note && row.id !== "months")
    .reduce((total, row) => total + (row.amount ?? 0), 0);

  return { services, pld, hasMonthlyService, rows, pending, monthly, catchup, months };
}

function getQuoteRequirements(estimate) {
  const requirements = [];
  if (!estimate.services.length) requirements.push("Selecciona al menos un servicio.");
  if (!/^[1-9][0-9]{1,14}$/.test(WHATSAPP_BUSINESS_NUMBER)) {
    requirements.push("Configura el número de WhatsApp Business de Synergía para habilitar este botón");
  }
  return requirements;
}

function render() {
  const estimate = getEstimate();
  const { services, hasMonthlyService, pending, monthly, catchup, pld, rows } = estimate;
  const monthlyPartial = hasMonthlyService && rows.some((row) => row.id !== "months" && row.amount === null);
  byId("status").hidden = !pending.length;
  byId("monthly").textContent = services.length ? `${pesos.format(monthly)} MXN` : "—";
  byId("monthly-note").textContent = monthlyPartial ? "Subtotal confirmado" : "";
  byId("catchup").textContent = services.length
    ? catchup === null ? "Por estimar" : `${pesos.format(catchup)} MXN`
    : "—";
  byId("catchup").parentElement.classList.toggle("pending", Boolean(services.length && catchup === null));

  const breakdown = byId("breakdown");
  breakdown.replaceChildren();
  for (const row of rows) {
    const line = document.createElement("div");
    line.className = "line";
    const label = document.createElement("dt");
    label.textContent = row.label;
    if (row.id === lastChanged) {
      line.classList.add("changed");
      const badge = document.createElement("span");
      badge.className = "badge";
      badge.textContent = "Último cambio";
      label.append(badge);
    }
    const value = document.createElement("dd");
    if (row.note) value.textContent = row.note;
    else if (row.selected === false) value.textContent = "Sin seleccionar";
    else if (row.amount === null) {
      value.className = "badge pending";
      value.textContent = "Por confirmar";
    } else value.textContent = pesos.format(row.amount);
    line.append(label, value);
    breakdown.append(line);
  }

  byId("pending-note").hidden = !pending.length;
  byId("pending-note").textContent = pending.length
    ? `Queda por estimar: ${pending.join("; ")}.`
    : "";
  byId("pld-note").hidden = !pld;
  byId("pld-note").textContent = pld ? PLD_NOTICE : "";

  const requirements = getQuoteRequirements(estimate);
  byId("quote").setAttribute("aria-disabled", String(Boolean(requirements.length)));
  byId("quote-help").textContent = requirements.join(" ");
}

function buildMessage(estimate) {
  const { services, rows, pending, monthly, catchup, months, pld, hasMonthlyService } = estimate;
  const monthlyRows = rows.filter((row) => !row.note && row.id !== "months" && row.selected !== false);
  const monthlyPartial = hasMonthlyService && monthlyRows.some((row) => row.amount === null);
  const breakdown = monthlyRows.map((row) => {
    const amount = row.amount === null ? "Por confirmar; importe por estimar" : pesos.format(row.amount);
    return `- ${row.label}: ${amount}`;
  });
  const once = catchup === null
    ? "Por estimar (meses pendientes por confirmar)."
    : `${pesos.format(catchup)} MXN por única vez (${months} ${months === 1 ? "mes" : "meses"}).`;
  return [
    "Hola, equipo de Synergía. Solicito validar el siguiente estimado para preparar una propuesta de servicios.",
    "",
    `Servicios: ${new Intl.ListFormat("es-MX").format(services)}`,
    `Mensualidad estimada: ${pesos.format(monthly)} MXN${monthlyPartial ? " (subtotal confirmado)" : ""}`,
    ...breakdown,
    "",
    `Puesta al día: ${once}`,
    `Datos por confirmar: ${pending.length ? pending.map((item) => `${item} por estimar`).join("; ") : "ninguno"}.`,
    ...(pld ? [`PLD: ${PLD_NOTICE}`] : []),
    "",
    RATES_NOTICE,
  ].join("\n");
}

function buildWhatsAppUrl(number, estimate) {
  return `https://wa.me/${number}?text=${encodeURIComponent(buildMessage(estimate))}`;
}

form.addEventListener("submit", (event) => event.preventDefault());
form.addEventListener("input", (event) => {
  const field = event.target;
  lastChanged = field.name === "platforms" ? "platforms" : field.id.replace(/-unknown$/, "");
  if (field.id.endsWith("-unknown")) byId(lastChanged).disabled = field.checked;
  if (field.type === "number") {
    const invalid = !field.validity.valid
      || (field.value !== "" && !Number.isSafeInteger(field.valueAsNumber));
    field.setAttribute("aria-invalid", String(invalid));
    if (invalid) {
      field.setCustomValidity("Ingresa un número entero mayor o igual que cero.");
      field.reportValidity();
      field.setCustomValidity("");
    }
  }
  render();
});

byId("quote").addEventListener("click", () => {
  // Lee el escenario en el momento del clic para usar los valores más recientes.
  const estimate = getEstimate();
  if (getQuoteRequirements(estimate).length) return;
  window.open(buildWhatsAppUrl(WHATSAPP_BUSINESS_NUMBER, estimate), "_blank", "noopener,noreferrer");
});

byId("rates").textContent = RATES_NOTICE;
render();

