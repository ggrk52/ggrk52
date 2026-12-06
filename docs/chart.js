const slider = document.querySelector('#week');
const status = document.querySelector('#week-summary');
const daysList = document.querySelector('#days');
const plot = document.querySelector('#signal');
const namespace = 'http://www.w3.org/2000/svg';
const number = new Intl.NumberFormat('ru');
const date = new Intl.DateTimeFormat('ru', { day: 'numeric', month: 'long', timeZone: 'UTC' });

try {
  const response = await fetch('./weeks.json');
  if (!response.ok) throw new Error('Данные графика недоступны');

  const weeks = (await response.json()).map(({ start, days }) => ({
    start: new Date(start),
    days,
    total: days.reduce((sum, day) => sum + day, 0)
  }));
  const peak = Math.max(...weeks.map(week => week.total));
  const baseline = 155;
  const left = 20;
  const step = 660 / weeks.length;
  const x = index => left + (index + 0.5) * step;
  const y = total => baseline - 120 * total / Math.max(1, peak);

  function svg(tag, attributes) {
    const element = document.createElementNS(namespace, tag);
    for (const [name, value] of Object.entries(attributes)) element.setAttribute(name, value);
    plot.append(element);
    return element;
  }

  for (const line of [35, 65, 95, 125, baseline]) {
    svg('line', { x1: left, y1: line, x2: 680, y2: line, class: 'grid-line' });
  }
  for (let week = 0; week <= weeks.length; week += 4) {
    const line = left + week * step;
    svg('line', { x1: line, y1: 20, x2: line, y2: baseline, class: 'grid-line' });
  }

  const signal = weeks.map(({ total }, index) => {
    const start = left + step * index;
    return index === 0 ? `M ${start},${y(total)} h ${step}` : `V ${y(total)} h ${step}`;
  }).join(' ');
  svg('path', { d: signal, class: 'trace' });
  const cursor = svg('line', { y1: 20, y2: baseline, class: 'cursor' });
  const sample = svg('circle', { r: 5, class: 'sample' });

  function select(index) {
    const week = weeks[index];
    const end = new Date(week.start);
    end.setUTCDate(end.getUTCDate() + 6);
    const range = `${date.format(week.start)} — ${date.format(end)}`;
    const count = number.format(week.total);
    slider.value = index;
    slider.setAttribute('aria-valuetext', `${range}. Вклады: ${count}`);
    status.textContent = `${range} · Вклады: ${count}`;
    cursor.setAttribute('x1', x(index));
    cursor.setAttribute('x2', x(index));
    sample.setAttribute('cx', x(index));
    sample.setAttribute('cy', y(week.total));

    const days = week.days.map((total, offset) => {
      const current = new Date(week.start);
      current.setUTCDate(current.getUTCDate() + offset);
      const item = document.createElement('li');
      const label = document.createElement('span');
      label.textContent = date.format(current);
      const amount = document.createElement('strong');
      amount.textContent = number.format(total);
      item.append(label, amount);
      return item;
    });
    daysList.replaceChildren(...days);
  }

  slider.max = weeks.length - 1;
  slider.disabled = false;
  slider.addEventListener('input', () => select(slider.valueAsNumber));
  plot.addEventListener('click', event => {
    const position = new DOMPoint(event.clientX, event.clientY).matrixTransform(
      plot.getScreenCTM().inverse()
    );
    const index = Math.floor((position.x - left) / step);
    select(Math.max(0, Math.min(weeks.length - 1, index)));
  });
  document.querySelector('#total').textContent = number.format(
    weeks.reduce((sum, week) => sum + week.total, 0)
  );
  select(weeks.findIndex(week => week.total === peak));
} catch (error) {
  status.textContent = 'Не удалось загрузить данные графика.';
  console.error(error);
}
