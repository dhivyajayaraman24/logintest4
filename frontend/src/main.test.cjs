const { flushSync } = require('react-dom');

/** Run 7fc78c80271141869913a372dd4bab4d, TASK-002, AC-002: verifies the heading mounts. */
test('mounts the Internal Test Login heading into the root', () => {
  const container = document.createElement('div');
  container.id = 'root';
  document.body.append(container);

  flushSync(() => {
    require('./main.jsx');
  });

  expect(container.querySelector('main > h1')?.textContent).toBe('Internal Test Login');
});
