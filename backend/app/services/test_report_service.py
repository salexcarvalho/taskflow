"""Relatório PDF de cobertura de testes (WeasyPrint + Jinja2).

O import do WeasyPrint é tardio de propósito: ele depende de libs nativas
(pango/cairo) que nem sempre estão presentes no host de desenvolvimento, e
uma falha ali não pode derrubar o boot da API.
"""

from __future__ import annotations

from datetime import datetime
from typing import Sequence

from fastapi import HTTPException, status
from jinja2 import Template

from app.models.testing import TestModule
from app.services.test_scenario_service import TEST_RESULT_LABELS, TEST_RESULTS

REPORT_TEMPLATE = Template(
    """
<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <style>
    @page { size: A4 landscape; margin: 18mm 14mm; }
    body { font-family: "DejaVu Sans", Helvetica, Arial, sans-serif; color: #0f172a; font-size: 10pt; }
    h1 { font-size: 18pt; margin: 0 0 2mm; }
    h2 { font-size: 12pt; margin: 8mm 0 2mm; }
    .meta { color: #64748b; font-size: 9pt; margin-bottom: 6mm; }
    .cards { display: flex; gap: 4mm; margin-bottom: 4mm; }
    .card { border: 1px solid #cbd5e1; border-radius: 3mm; padding: 3mm 4mm; flex: 1; }
    .card .label { font-size: 8pt; text-transform: uppercase; color: #64748b; letter-spacing: .04em; }
    .card .value { font-size: 16pt; font-weight: 700; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 4mm; }
    th, td { border: 1px solid #cbd5e1; padding: 1.6mm 2mm; text-align: left; }
    th { background: #f1f5f9; font-size: 9pt; }
    td.num, th.num { text-align: right; }
  </style>
</head>
<body>
  <h1>Status de testes — cobertura por prioridade e app</h1>
  <p class="meta">Gerado em {{ generated_at }} · {{ progress.total_scenarios }} cenários</p>

  <div class="cards">
    <div class="card"><div class="label">Executados</div><div class="value">{{ progress.executed }}</div></div>
    <div class="card"><div class="label">Taxa de execução</div><div class="value">{{ (progress.execution_rate * 100) | round(1) }}%</div></div>
    <div class="card"><div class="label">Taxa de aprovação</div><div class="value">{{ (progress.pass_rate * 100) | round(1) }}%</div></div>
    {% for result in results %}
    <div class="card"><div class="label">{{ labels[result] }}</div><div class="value">{{ progress.by_result.get(result, 0) }}</div></div>
    {% endfor %}
  </div>

  <h2>Por prioridade</h2>
  <table>
    <thead><tr><th>Prioridade</th>{% for result in results %}<th class="num">{{ labels[result] }}</th>{% endfor %}<th class="num">Total</th></tr></thead>
    <tbody>
      {% for key, counts in progress.by_priority | dictsort %}
      <tr><td>{{ key }}</td>{% for result in results %}<td class="num">{{ counts.get(result, 0) }}</td>{% endfor %}<td class="num">{{ counts.values() | sum }}</td></tr>
      {% else %}
      <tr><td colspan="{{ results | length + 2 }}">Nenhum cenário importado.</td></tr>
      {% endfor %}
    </tbody>
  </table>

  <h2>Por app</h2>
  <table>
    <thead><tr><th>App</th>{% for result in results %}<th class="num">{{ labels[result] }}</th>{% endfor %}<th class="num">Total</th></tr></thead>
    <tbody>
      {% for key, counts in progress.by_app | dictsort %}
      <tr><td>{{ key }}</td>{% for result in results %}<td class="num">{{ counts.get(result, 0) }}</td>{% endfor %}<td class="num">{{ counts.values() | sum }}</td></tr>
      {% else %}
      <tr><td colspan="{{ results | length + 2 }}">Nenhum cenário importado.</td></tr>
      {% endfor %}
    </tbody>
  </table>

  <h2>Por módulo</h2>
  <table>
    <thead>
      <tr>
        <th>Chave</th><th>Módulo</th><th>App</th><th>Prioridade</th><th>Cobertura e2e</th>
        {% for result in results %}<th class="num">{{ labels[result] }}</th>{% endfor %}
        <th class="num">Total</th>
      </tr>
    </thead>
    <tbody>
      {% for module, counts in modules %}
      <tr>
        <td>{{ module.key }}</td>
        <td>{{ module.name }}</td>
        <td>{{ module.app or '—' }}</td>
        <td>{{ module.priority or '—' }}</td>
        <td>{{ module.e2e_coverage or '—' }}</td>
        {% for result in results %}<td class="num">{{ counts.get(result, 0) }}</td>{% endfor %}
        <td class="num">{{ counts.values() | sum }}</td>
      </tr>
      {% else %}
      <tr><td colspan="{{ results | length + 6 }}">Nenhum módulo importado.</td></tr>
      {% endfor %}
    </tbody>
  </table>
</body>
</html>
"""
)


def render_coverage_html(
    *,
    progress: dict,
    modules: Sequence[tuple[TestModule, dict[str, int]]],
) -> str:
    return REPORT_TEMPLATE.render(
        progress=progress,
        modules=modules,
        results=list(TEST_RESULTS),
        labels=TEST_RESULT_LABELS,
        generated_at=datetime.now().strftime("%d/%m/%Y %H:%M"),
    )


def render_coverage_pdf(
    *,
    progress: dict,
    modules: Sequence[tuple[TestModule, dict[str, int]]],
) -> bytes:
    html = render_coverage_html(progress=progress, modules=modules)
    try:
        from weasyprint import HTML  # noqa: PLC0415 - import tardio proposital
    except Exception as exc:  # pragma: no cover - depende de libs nativas
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "Geração de PDF indisponível: WeasyPrint não pôde ser carregado "
                f"neste host ({exc}). Instale as dependências nativas (pango/cairo)."
            ),
        ) from exc

    return HTML(string=html).write_pdf()
