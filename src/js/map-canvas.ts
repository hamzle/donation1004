/** Draws the decorative course map independently from the screen rendering. */
export function drawMaps(fixture) {
  for (const container of document.querySelectorAll('[data-map]')) {
    const item = fixture.find((course) => course.id === container.dataset.map);
    const canvas = container.querySelector('canvas');
    const context = canvas.getContext('2d');
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    const dpr = devicePixelRatio || 1;
    if (!item || !width || !height) continue;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    context.scale((width * dpr) / 100, (height * dpr) / 100);
    const line = (points, color, lineWidth) => {
      context.beginPath();
      context.moveTo(...points[0]);
      points.slice(1).forEach((point) => context.lineTo(...point));
      context.lineJoin = 'round';
      context.lineCap = 'round';
      context.strokeStyle = color;
      context.lineWidth = lineWidth;
      context.stroke();
    };

    context.fillStyle = '#eef0e6'; context.fillRect(0, 0, 100, 100);
    context.fillStyle = '#dfe9d4';
    [[69, 7, 24, 20], [8, 28, 19, 14], [51, 67, 39, 17], [32, 10, 14, 17]].forEach((rect) => context.fillRect(...rect));
    for (let index = -30; index < 110; index += 8) line([[index, 0], [index + 8, 37], [index + 3, 72], [index + 18, 100]], index % 3 === 0 ? '#fffdf4' : '#faf9ef', index % 3 === 0 ? .65 : .4);
    for (let index = 5; index < 100; index += 10) line([[0, index], [26, index + 4], [60, index - 4], [100, index + 6]], '#fcfbf3', .7);
    for (const points of [[[0,29],[26,34],[53,26],[100,23]], [[0,86],[38,80],[73,88],[100,75]], [[15,0],[28,37],[39,71],[35,100]], [[76,0],[74,27],[63,68],[72,100]]]) line(points, '#fdf7db', 1.6);
    context.beginPath();
    context.moveTo(-5, 86); context.bezierCurveTo(20, 88, 30, 70, 47, 66); context.bezierCurveTo(70, 59, 91, 73, 105, 58);
    context.lineTo(105, 72); context.bezierCurveTo(88, 87, 68, 72, 49, 80); context.bezierCurveTo(30, 83, 20, 102, -5, 98);
    context.closePath(); context.fillStyle = '#b9d9dd'; context.fill();
    line(item.route, '#fffcf4', 2.8); line(item.route, '#397459', 1.65);
  }
}
