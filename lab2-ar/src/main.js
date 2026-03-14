import { initTask1 } from './src/task1/task1.js';
import { initTask2 } from './src/task2/task2.js';
import { initTask3 } from './src/task3/task3.js';
import { initTask4 } from './src/task4/task4.js';


const urlParams = new URLSearchParams(window.location.search);
const currentTask = urlParams.get('task');

if (currentTask) {
    document.getElementById('app').style.display = 'none';

    switch (currentTask) {
        case '1':
            initTask1();
            break;
        case '2':
            initTask2();
            break;
        case '3':
            initTask3();
            break;
        case '4':
            initTask4();
            break;
    }
}