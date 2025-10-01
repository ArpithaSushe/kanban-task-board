// Global variables
let tasks = [];
let draggingId = null;

// Elements
const todoList = document.getElementById('todo-list');
const inProgressList = document.getElementById('in-progress-list');
const completedList = document.getElementById('completed-list');
const todoInput = document.getElementById('todo-input');
const addTodoBtn = document.getElementById('add-todo-btn');
const progressBar = document.getElementById('progress-bar');
const progressText = document.getElementById('progress-text');

const VALID_STATUSES = ['todo', 'in-progress', 'completed'];

function saveTasks() {
  localStorage.setItem('kanbanTasks', JSON.stringify(tasks));
}

function addTask() {
  const title = todoInput.value.trim();
  if (!title) return;
  const newTask = {
    id: Date.now().toString(),
    title,
    status: 'todo'
  };
  tasks.push(newTask);
  saveTasks();
  renderTasks();
  todoInput.value = '';
}

function updateProgress() {
  const total = tasks.length;
  const completed = tasks.filter(t => t.status === 'completed').length;
  if (total === 0) {
    progressBar.style.width = '0%';
    progressText.textContent = '0/0';
  } else {
    const percent = (completed / total) * 100;
    progressBar.style.width = `${percent}%`;
    progressText.textContent = `${completed}/${total}`;
  }
}

function createTaskCard(task) {
  const card = document.createElement('div');
  card.className = 'task-card';
  card.setAttribute('draggable', 'true');
  card.dataset.id = task.id;

  // Task title
  const title = document.createElement('span');
  title.textContent = task.title;
  title.className = 'task-title';

  // Inline edit on double-click
  title.addEventListener('dblclick', () => {
    const input = document.createElement('input');
    input.type = 'text';
    input.value = task.title;
    input.className = 'edit-input';

    // Replace title with input
    card.replaceChild(input, title);
    input.focus();

    const save = () => {
      const newTitle = input.value.trim();
      if (newTitle !== '') {
        task.title = newTitle;
        saveTasks();
      }
      renderTasks();
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') save();
    });
    input.addEventListener('blur', save);
  });

  // ✅ Done/Undo button
  const doneBtn = document.createElement('button');
  doneBtn.textContent = task.status === 'completed' ? '↩️ Undo' : '✅ Done';
  doneBtn.className = 'task-btn done';
  doneBtn.addEventListener('click', () => {
    if (task.status === 'completed') {
      task.status = 'todo'; // Move back to To Do
    } else {
      task.status = 'completed'; // Mark as completed
    }
    saveTasks();
    renderTasks();
  });

  // 🗑️ Delete button
  const deleteBtn = document.createElement('button');
  deleteBtn.textContent = '🗑️';
  deleteBtn.className = 'task-btn delete';
  deleteBtn.addEventListener('click', () => {
    tasks = tasks.filter(t => t.id !== task.id);
    saveTasks();
    renderTasks();
  });

  // Buttons container
  const btns = document.createElement('div');
  btns.className = 'task-actions';
  btns.appendChild(doneBtn);
  btns.appendChild(deleteBtn);

  // Add to card
  card.appendChild(title);
  card.appendChild(btns);

  // Dragging events
  card.addEventListener('dragstart', (e) => {
    draggingId = task.id;
    card.classList.add('dragging');
    e.dataTransfer.setData('text/plain', task.id);
    e.dataTransfer.effectAllowed = 'move';
  });

  card.addEventListener('dragend', () => {
    draggingId = null;
    card.classList.remove('dragging');
  });

  return card;
}



function renderTasks() {
  // clear lists
  todoList.innerHTML = '';
  inProgressList.innerHTML = '';
  completedList.innerHTML = '';

  tasks.forEach(task => {
    const card = createTaskCard(task);
    if (task.status === 'todo') todoList.appendChild(card);
    else if (task.status === 'in-progress') inProgressList.appendChild(card);
    else completedList.appendChild(card);
  });

  updateProgress();
}

// helper to find element to insert before while dragging
function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.task-card:not(.dragging)')];

  const closest = draggableElements.reduce((closestSoFar, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    if (offset < 0 && offset > closestSoFar.offset) {
      return { offset: offset, element: child };
    } else {
      return closestSoFar;
    }
  }, { offset: Number.NEGATIVE_INFINITY });

  return closest.element || null;
}

// Drop handling with ordering
function handleDropOnList(e) {
  e.preventDefault();

  // get id from draggingId or dataTransfer as fallback
  const id = draggingId || e.dataTransfer.getData('text/plain');
  if (!id) return;

  const listStatus = this.dataset.status;
  const oldIndex = tasks.findIndex(t => t.id === id);
  if (oldIndex === -1) return;

  // Remove moving task from tasks array
  const [movingTask] = tasks.splice(oldIndex, 1);

  // Set new status
  movingTask.status = VALID_STATUSES.includes(listStatus) ? listStatus : 'todo';

  // Decide insertion index based on where user dropped (after element)
  const afterEl = getDragAfterElement(this, e.clientY);
  if (!afterEl) {
    // append to end of this column
    // find last index of this.status tasks and insert after them
    // but simpler: find first index of a task in tasks that has different status and insert accordingly
    // We'll push to the end (after existing tasks)
    tasks.push(movingTask);
  } else {
    const afterId = afterEl.dataset.id;
    const afterIndex = tasks.findIndex(t => t.id === afterId);
    // if afterIndex is -1 (rare) just push
    if (afterIndex === -1) tasks.push(movingTask);
    else tasks.splice(afterIndex, 0, movingTask);
  }

  saveTasks();
  renderTasks();
}

// when dragging over, allow drop and show insertion preview
function handleDragOver(e) {
  e.preventDefault();
  const id = draggingId || e.dataTransfer.getData('text/plain');
  if (!id) return;
  const draggingEl = document.querySelector(`[data-id="${id}"]`);
  if (!draggingEl) return;

  const afterEl = getDragAfterElement(this, e.clientY);
  if (!afterEl) {
    this.appendChild(draggingEl);
  } else {
    this.insertBefore(draggingEl, afterEl);
  }
}

function init() {
  // Load and sanitize stored tasks
  const stored = localStorage.getItem('kanbanTasks');
  if (stored) {
    try {
      const parsed = JSON.parse(stored);
      if (Array.isArray(parsed)) {
        tasks = parsed
          .filter(t => t && t.id && t.title)
          .map(t => ({
            id: String(t.id),
            title: String(t.title),
            status: VALID_STATUSES.includes(t.status) ? t.status : 'todo'
          }));
      } else {
        tasks = [];
      }
    } catch (err) {
      // invalid JSON — clear it
      localStorage.removeItem('kanbanTasks');
      tasks = [];
    }
  }

  addTodoBtn.addEventListener('click', addTask);
  todoInput.addEventListener('keyup', (e) => {
    if (e.key === 'Enter') addTask();
  });

  document.querySelectorAll('.task-list').forEach(list => {
    list.addEventListener('dragover', handleDragOver);
    list.addEventListener('drop', handleDropOnList);
  });

  renderTasks();
}

// run
init();
