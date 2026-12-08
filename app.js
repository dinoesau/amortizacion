const $ = (id) => document.getElementById(id);

const fmtMoney = (n) =>
  new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);

const fmtPct = (n) =>
  `${new Intl.NumberFormat("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n)}%`;

function parseNumber(value, field) {
  const n = Number(String(value).trim().replace(/,/g, ""));
  if (!Number.isFinite(n)) throw new Error(`Revisa el campo ${field}: no es un número válido.`);
  return n;
}

// Plazo en meses o años — por debajo siempre se calcula en meses.
let plazoMode = "meses"; // "meses" | "anios"

function mesesFromInput(rawPlazo) {
  if (plazoMode === "anios") {
    if (!Number.isInteger(rawPlazo) || rawPlazo < 1 || rawPlazo > 30)
      throw new Error("Los años deben ser un entero entre 1 y 30.");
    return rawPlazo * 12;
  }
  const meses = Math.trunc(rawPlazo);
  if (!Number.isInteger(meses) || meses < 1 || meses > 360)
    throw new Error("Los meses deben ser un entero entre 1 y 360.");
  return meses;
}

function setPlazoMode(mode, opts = {}) {
  plazoMode = mode === "anios" ? "anios" : "meses";
  const isAnios = plazoMode === "anios";
  const btnMeses = $("btn-meses");
  const btnAnios = $("btn-anios");
  const label = $("label-meses");
  const input = $("meses");

  btnMeses.classList.toggle("is-selected", !isAnios);
  btnAnios.classList.toggle("is-selected", isAnios);
  btnMeses.setAttribute("aria-selected", String(!isAnios));
  btnAnios.setAttribute("aria-selected", String(isAnios));

  label.textContent = isAnios ? "Plazo (años)" : "Plazo (meses)";
  input.min = isAnios ? "1" : "1";
  input.max = isAnios ? "30" : "360";
  input.step = "1";

  if (opts.convert) {
    const current = Number(String(input.value).replace(/,/g, ""));
    if (Number.isFinite(current) && current > 0) {
      if (isAnios) {
        // Venía de meses → años, redondea a entero.
        input.value = String(Math.min(30, Math.max(1, Math.round(current / 12))));
      } else {
        // Venía de años → meses.
        input.value = String(Math.min(360, Math.max(1, Math.round(current * 12))));
      }
    } else {
      input.value = "";
    }
  }

  updatePlazoEquiv();
}

function updatePlazoEquiv() {
  const el = $("plazo-equiv");
  if (!el) return;
  const raw = Number(String($("meses").value).replace(/,/g, ""));
  if (!Number.isFinite(raw) || raw <= 0) {
    el.textContent = plazoMode === "anios" ? "1 a 30 años · ideal coche e hipoteca" : "1 a 360 meses";
    return;
  }
  if (plazoMode === "anios") {
    const m = Math.round(raw * 12);
    el.textContent = `equivale a ${m} meses · ${m} pagos mensuales`;
  } else {
    const m = Math.trunc(raw);
    if (m % 12 === 0) {
      el.textContent = `${m} pagos mensuales · equivale a ${m / 12} años`;
    } else {
      el.textContent = `${m} pagos mensuales`;
    }
  }
}

function resetResumen() {
  $("res-mensualidad").textContent = "$—";
  $("res-mensualidad-detalle").textContent = "capital + interés, sin IVA";
  $("res-primer-pago-iva").textContent = "$—";
  $("res-cat-con-iva").textContent = "—%";
  $("res-cat-detalle").textContent = "CAT sin IVA × 1.16";
  $("res-comision-total").textContent = "$—";
  $("res-comision-mensual").textContent = "$— / mes + IVA";
  $("res-total-intereses").textContent = "$—";
  $("res-total-iva").textContent = "$—";
  $("res-total-pagar").textContent = "$—";
  $("res-gran-total").textContent = "$—";
  $("res-nota").textContent = "";
  $("tabla-body").innerHTML = "";
  $("tot-capital").textContent = "$—";
  $("tot-interes").textContent = "$—";
  $("tot-iva").textContent = "$—";
  $("tot-pago").textContent = "$—";
}

function calcular() {
  const errorEl = $("error");
  errorEl.hidden = true;
  errorEl.textContent = "";

  // Estado inicial vacío: sin valores no hay cálculo ni error.
  const vacio =
    $("monto").value.trim() === "" ||
    $("meses").value.trim() === "" ||
    $("tasa").value.trim() === "" ||
    $("cat").value.trim() === "";
  if (vacio) {
    resetResumen();
    updatePlazoEquiv();
    return null;
  }

  try {
    const monto = parseNumber($("monto").value, "monto");
    const rawPlazo = parseNumber($("meses").value, "plazo");
    const meses = mesesFromInput(rawPlazo);
    const tasaAnualPct = parseNumber($("tasa").value, "tasa de interés");
    const catSinIvaPct = parseNumber($("cat").value, "CAT");
    const ivaTasa = 0.16;

    if (monto <= 0) throw new Error("El monto debe ser mayor a 0.");
    if (tasaAnualPct < 0 || tasaAnualPct > 200) throw new Error("La tasa debe estar entre 0 y 200%.");
    if (catSinIvaPct < 0 || catSinIvaPct > 500) throw new Error("El CAT debe estar entre 0 y 500%.");

    const tasaAnual = tasaAnualPct / 100;
    const catSinIva = catSinIvaPct / 100;
    const i = tasaAnual / 12;
    const iCat = catSinIva / 12;

    // Mensualidad sistema francés. Si i=0, es monto/n.
    const mensualidad =
      i === 0 ? monto / meses : (monto * i) / (1 - Math.pow(1 + i, -meses));
    const pagoCat =
      iCat === 0 ? monto / meses : (monto * iCat) / (1 - Math.pow(1 + iCat, -meses));

    const catConIva = catSinIva * (1 + ivaTasa);
    const comisionTotalSinIva = Math.max(0, (pagoCat - mensualidad) * meses);
    const comisionMensualSinIva = comisionTotalSinIva / meses;
    const comisionTotalConIva = comisionTotalSinIva * (1 + ivaTasa);

    let saldo = monto;
    let totalIntereses = 0;
    let totalIva = 0;
    let totalPagosConIva = 0;
    const rows = [];

    for (let k = 1; k <= meses; k++) {
      const saldoInicial = saldo;
      const interes = saldoInicial * i;
      const iva = interes * ivaTasa;
      let capital = mensualidad - interes;

      // Ajuste de centavos en la última fila para cerrar en 0.
      if (k === meses) {
        capital = saldoInicial;
      }

      const pagoConIva = capital + interes + iva;
      saldo = Math.max(0, saldoInicial - capital);

      // Corrige -0.00 por flotantes
      if (Math.abs(saldo) < 0.005) saldo = 0;

      totalIntereses += interes;
      totalIva += iva;
      totalPagosConIva += pagoConIva;

      rows.push({
        n: k,
        saldoInicial,
        capital,
        interes,
        iva,
        pagoConIva,
        saldoFinal: saldo,
      });
    }

    const totalPagar = totalPagosConIva; // capital + intereses + IVA
    const granTotal = totalPagar + comisionTotalConIva;

    // ---- Pintar resumen ----
    const plazoDetalle =
      plazoMode === "anios"
        ? `tasa mensual ${(i * 100).toFixed(4)}% · ${meses} pagos iguales sin IVA (${rawPlazo} años)`
        : `tasa mensual ${(i * 100).toFixed(4)}% · ${meses} pagos iguales sin IVA`;
    $("res-mensualidad").textContent = fmtMoney(mensualidad);
    $("res-mensualidad-detalle").textContent = plazoDetalle;
    $("res-primer-pago-iva").textContent = fmtMoney(rows[0].pagoConIva);
    $("res-cat-con-iva").textContent = fmtPct(catConIva * 100);
    $("res-cat-detalle").textContent = `${fmtPct(catSinIvaPct)} sin IVA × 1.16`;
    $("res-comision-total").textContent = fmtMoney(comisionTotalConIva);
    $("res-comision-mensual").textContent =
      `${fmtMoney(comisionMensualSinIva)} / mes + IVA · total sin IVA ${fmtMoney(comisionTotalSinIva)}`;
    $("res-total-intereses").textContent = fmtMoney(totalIntereses);
    $("res-total-iva").textContent = fmtMoney(totalIva);
    $("res-total-pagar").textContent = fmtMoney(totalPagar);
    $("res-gran-total").textContent = fmtMoney(granTotal);
    const plazoNota =
      plazoMode === "anios"
        ? `Con monto ${fmtMoney(monto)} a ${rawPlazo} años (${meses} meses), tasa ${fmtPct(tasaAnualPct)} y CAT ${fmtPct(catSinIvaPct)} sin IVA: `
        : `Con monto ${fmtMoney(monto)} a ${meses} meses, tasa ${fmtPct(tasaAnualPct)} y CAT ${fmtPct(catSinIvaPct)} sin IVA: `;
    $("res-nota").textContent =
      plazoNota +
      `pagas ${fmtMoney(totalIntereses)} de intereses + ${fmtMoney(totalIva)} de IVA. ` +
      `Comisiones implícitas estimadas ${fmtMoney(comisionTotalSinIva)} sin IVA (${fmtMoney(comisionTotalConIva)} con IVA).`;
    updatePlazoEquiv();

    // ---- Pintar tabla ----
    const tbody = $("tabla-body");
    tbody.innerHTML = "";
    const frag = document.createDocumentFragment();
    for (const r of rows) {
      const tr = document.createElement("tr");
      tr.innerHTML =
        `<td>${r.n}</td>` +
        `<td>${fmtMoney(r.saldoInicial)}</td>` +
        `<td>${fmtMoney(r.capital)}</td>` +
        `<td>${fmtMoney(r.interes)}</td>` +
        `<td>${fmtMoney(r.iva)}</td>` +
        `<td>${fmtMoney(r.pagoConIva)}</td>` +
        `<td>${fmtMoney(r.saldoFinal)}</td>`;
      frag.appendChild(tr);
    }
    tbody.appendChild(frag);

    $("tot-capital").textContent = fmtMoney(rows.reduce((a, r) => a + r.capital, 0));
    $("tot-interes").textContent = fmtMoney(totalIntereses);
    $("tot-iva").textContent = fmtMoney(totalIva);
    $("tot-pago").textContent = fmtMoney(totalPagosConIva);

    return {
      monto,
      meses,
      plazoMode,
      plazoCapturado: rawPlazo,
      tasaAnualPct,
      catSinIvaPct,
      mensualidad,
      catConIvaPct: catConIva * 100,
      comisionTotalConIva,
      totalIntereses,
      totalIva,
      totalPagar,
      granTotal,
      rows,
    };
  } catch (e) {
    errorEl.textContent = e.message;
    errorEl.hidden = false;
    return null;
  }
}

function descargarCSV() {
  const rows = [...document.querySelectorAll("#tabla-body tr")].map((tr) =>
    [...tr.querySelectorAll("td")].map((td) => `"${td.textContent.replace(/"/g, '""')}"`)
  );
  const head = ["No", "Saldo inicial", "Capital", "Interes", "IVA 16%", "Pago con IVA", "Saldo final"];
  const csv = [head.join(","), ...rows.map((r) => r.join(","))].join("\n");
  const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "tabla-amortizacion.csv";
  a.click();
  URL.revokeObjectURL(a.href);
}

document.getElementById("form").addEventListener("submit", (e) => {
  e.preventDefault();
  calcular();
});

$("btn-meses").addEventListener("click", () => {
  setPlazoMode("meses", { convert: true });
  calcular();
});

$("btn-anios").addEventListener("click", () => {
  setPlazoMode("anios", { convert: true });
  calcular();
});

// Recalcular en vivo para que el browse-test vea el valor correcto al escribir.
for (const id of ["monto", "meses", "tasa", "cat"]) {
  $(id).addEventListener("input", () => {
    updatePlazoEquiv();
    calcular();
  });
}

function descargarPDF() {
  const errorEl = $("error");
  const data = calcular();
  if (!data) {
    if (errorEl.hidden) {
      errorEl.textContent = "Llena monto, plazo, tasa y CAT para generar el PDF.";
      errorEl.hidden = false;
    }
    return;
  }

  try {
    const JSPDF = window.jspdf && window.jspdf.jsPDF;
    if (!JSPDF) {
      throw new Error("No se pudo cargar la librería PDF. Revisa tu conexión e intenta de nuevo.");
    }
    const doc = new JSPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    if (typeof doc.autoTable !== "function") {
      throw new Error("No se pudo cargar la librería PDF (autotable). Revisa tu conexión e intenta de nuevo.");
    }

    const pageWidth = doc.internal.pageSize.getWidth();
    const margin = 40;
    let y = 48;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    doc.text("Tabla de amortización · Simulador de crédito", margin, y);
    y += 18;

    const drawFooter = (hook) => {
      const pageCount = doc.internal.getNumberOfPages();
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      doc.text(
        "Estimación con tasa fija, pagos mensuales iguales y tasa mensual = anual / 12. No es una oferta de crédito.",
        margin,
        doc.internal.pageSize.getHeight() - 28
      );
      doc.text(
        `Página ${hook.pageNumber} de ${pageCount}`,
        pageWidth - margin,
        doc.internal.pageSize.getHeight() - 28,
        { align: "right" }
      );
    };

    const plazoTxt =
      data.plazoMode === "anios"
        ? `${data.plazoCapturado} años (${data.meses} meses)`
        : `${data.meses} meses`;
    // Resumen como tabla compacta 3x2 (tres pares concepto-valor por fila).
    const resumenItems = [
      ["Monto del préstamo", fmtMoney(data.monto)],
      ["Plazo", plazoTxt],
      ["Tasa anual", fmtPct(data.tasaAnualPct)],
      ["CAT sin IVA", fmtPct(data.catSinIvaPct)],
      ["Mensualidad base (capital + interés, sin IVA)", fmtMoney(data.mensualidad)],
      ["Primer pago con IVA", fmtMoney(data.rows[0].pagoConIva)],
      ["CAT con IVA", fmtPct(data.catConIvaPct)],
      ["Comisión total con IVA", fmtMoney(data.comisionTotalConIva)],
      ["Total intereses", fmtMoney(data.totalIntereses)],
      ["Total IVA (16% sobre intereses)", fmtMoney(data.totalIva)],
      ["Total a pagar (capital + interés + IVA)", fmtMoney(data.totalPagar)],
      ["Total + comisiones (costo total estimado)", fmtMoney(data.granTotal)],
    ];
    const resumenBody = [];
    for (let i = 0; i < resumenItems.length; i += 3) {
      resumenBody.push([...resumenItems[i], ...resumenItems[i + 1], ...resumenItems[i + 2]]);
    }
    doc.autoTable({
      startY: y,
      head: [["Concepto", "Valor", "Concepto", "Valor", "Concepto", "Valor"]],
      body: resumenBody,
      styles: { font: "helvetica", fontSize: 9 },
      headStyles: { fillColor: [28, 43, 66], textColor: 255, fontStyle: "bold" },
      columnStyles: {
        0: { fontStyle: "bold" },
        1: { halign: "right" },
        2: { fontStyle: "bold" },
        3: { halign: "right" },
        4: { fontStyle: "bold" },
        5: { halign: "right" },
      },
      margin: { left: margin, right: margin },
      didDrawPage: drawFooter,
    });
    y = doc.lastAutoTable.finalY + 18;

    const totalCapital = data.rows.reduce((a, r) => a + r.capital, 0);
    // Fila mes 0: desembolso inicial — saldo = monto, sin pagos aún.
    // Solo existe en el PDF; la tabla en pantalla sigue empezando en el mes 1.
    const pdfBody = [
      ["0", fmtMoney(data.monto), fmtMoney(0), fmtMoney(0), fmtMoney(0), fmtMoney(0), fmtMoney(data.monto)],
      ...data.rows.map((r) => [
        String(r.n),
        fmtMoney(r.saldoInicial),
        fmtMoney(r.capital),
        fmtMoney(r.interes),
        fmtMoney(r.iva),
        fmtMoney(r.pagoConIva),
        fmtMoney(r.saldoFinal),
      ]),
    ];
    doc.autoTable({
      startY: y,
      head: [["#", "Saldo inicial", "Capital", "Interés", "IVA 16%", "Pago con IVA", "Saldo final"]],
      body: pdfBody,
      foot: [[
        "Total",
        "—",
        fmtMoney(totalCapital),
        fmtMoney(data.totalIntereses),
        fmtMoney(data.totalIva),
        fmtMoney(data.totalPagar),
        fmtMoney(0),
      ]],
      styles: { font: "helvetica", fontSize: 9 },
      headStyles: { fillColor: [28, 43, 66], textColor: 255, fontStyle: "bold" },
      footStyles: { fillColor: [233, 242, 254], textColor: [16, 18, 20], fontStyle: "bold" },
      margin: { left: margin, right: margin },
      didDrawPage: drawFooter,
    });

    doc.save("tabla-amortizacion.pdf");
  } catch (e) {
    errorEl.textContent = e.message;
    errorEl.hidden = false;
  }
}

document.getElementById("btn-csv").addEventListener("click", descargarCSV);
document.getElementById("btn-pdf").addEventListener("click", descargarPDF);

// Cálculo inicial para que los valores de ejemplo sean visibles al abrir.
setPlazoMode("meses");
calcular();
