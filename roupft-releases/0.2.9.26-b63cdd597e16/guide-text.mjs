export const chapters=[
 {
  "title": [
   "Керування інструкцією",
   "Using the guide"
  ],
  "steps": [
   [
    "intro",
    "guide",
    "Керування інструкцією",
    "Using the guide",
    "Інструкція супроводжує роботу з Інтерактивним атласом РОУФПТ. Ознайомтеся з кнопками інструкції. Виконуйте запропоновані дії, натискайте «Далі» або обирайте розділ зі змісту. Можете вільно користуватися Атласом.",
    "The guide accompanies your work with the Interactive Atlas of ROUPFT. Get familiar with the guide controls. Complete the suggested actions, select Next or choose a section from the contents. You can use the Atlas freely."
   ]
  ]
 },
 {
  "title": [
   "Підготовка до розміщення",
   "Preparing the layout"
  ],
  "steps": [
   [
    "settings",
    "settingsToggle",
    "Налаштування",
    "Settings",
    "Відкрийте налаштування та розгорніть блок «Просторове розміщення». Спершу підготуємо полотно, а потім запустимо алгоритм. Якщо налаштування вже відкриті, натисніть «Далі».",
    "Open Settings and expand Spatial layout. We will prepare the canvas before starting the algorithm. If Settings is already open, select Next."
   ],
   [
    "zoom",
    "zoom",
    "Масштаб огляду",
    "Zoom",
    "Змініть масштаб огляду бігунком у блоці «Просторове розміщення», колесом миші або жестом на тачпаді. Масштаб 1:1 відповідає останньому центруванню (або початковій області огляду), 1:10 — десятикратному зменшенню, 2:1 — двократному збільшенню. Змінюється лише область огляду, а не сам граф. Якщо постійне центрування повертає масштаб назад, тимчасово вимкніть його.",
    "Change the view zoom using the slider in Spatial layout, the mouse wheel or a trackpad gesture. A scale of 1:1 represents the last centering (or the initial view), 1:10 is a tenfold reduction, and 2:1 is a twofold enlargement. Only the view changes, not the graph itself. If continuous centering resets the zoom, temporarily disable it."
   ],
   [
    "speed",
    "speed",
    "Швидкість розміщення",
    "Layout speed",
    "Налаштуйте швидкість візуалізації просторового розміщення. Зменште її, якщо хочете повільніше спостерігати за рухом вершин. Склад графа від цього не змінюється.",
    "Adjust the visualization speed of the spatial layout. Reduce it to observe the movement of nodes more slowly. This does not change the graph composition."
   ],
   [
    "fitOn",
    "fit",
    "Постійне центрування",
    "Continuous centering",
    "Увімкніть постійне центрування до запуску алгоритму, щоб граф не зник із поля зору. Якщо центрування вже ввімкнене, натисніть «Далі». Для одноразового центрування, коли режим вимкнений, натисніть кнопку двічі: увімкніть і вимкніть. Поки вершини рухатимуться, залиште режим увімкненим.",
    "Enable continuous centering before starting the algorithm to keep the graph in view. If it is already enabled, select Next. To center once while the mode is off, press the button twice to enable and disable it. Keep centering enabled while the nodes are moving."
   ],
   [
    "theme",
    "themeToggle",
    "Денна / нічна тема",
    "Light / dark theme",
    "Виберіть зручну для роботи тему. Повторне натискання повертає попередню тему.",
    "Choose a comfortable theme. Press again to return to the previous theme."
   ],
   [
    "fullscreen",
    "fullscreenToggle",
    "Віконний / повноекранний режим",
    "Windowed / fullscreen mode",
    "Перейдіть у повноекранний режим, щоб збільшити область огляду, або залиштеся у віконному режимі. Повторне натискання повертає попередній режим.",
    "Enter fullscreen to enlarge the viewing area or stay in windowed mode. Press again to return to the previous mode."
   ]
  ]
 },
 {
  "title": [
   "Просторове розміщення",
   "Spatial layout"
  ],
  "steps": [
   [
    "start",
    "transportToggle",
    "Почати розміщення",
    "Start the layout",
    "Натисніть «Почати» та поспостерігайте за рухом вершин. Граф уже побудовано за початковою схемою відношень. Алгоритм змінює його просторове розміщення, а не склад вершин і ребер.",
    "Press Start and observe the movement of the nodes. The graph has already been constructed from the initial relationship scheme. The algorithm changes the spatial layout, not the set of nodes and edges."
   ],
   [
    "pause",
    "transportToggle",
    "Призупинити розміщення",
    "Pause the layout",
    "Коли розміщення вершин буде зручним для дослідження, призупиніть алгоритм. Повторне натискання продовжить роботу з поточних координат.",
    "When the layout is suitable for exploration, pause the algorithm. Press the button again to resume from the current coordinates."
   ],
   [
    "refresh",
    "restart",
    "Оновити розміщення",
    "Reset the layout",
    "Натисніть «Оновити», щоб повернути вершини до початкового просторового розміщення. Склад графа і параметри візуалізації залишаться незмінними. Якщо хочете залишити поточне розміщення, натисніть «Далі».",
    "Press Reset to return the nodes to their initial positions. The graph composition and visualization settings remain unchanged. To keep the current layout, select Next."
   ],
   [
    "start",
    "transportToggle",
    "Спробувати знову",
    "Try again",
    "За бажанням запустіть розміщення ще раз. Можете змінити швидкість або просто перейти далі.",
    "If you wish, start the layout again. You can adjust the speed or simply continue to the next step."
   ],
   [
    "pause",
    "transportToggle",
    "Зафіксувати розміщення",
    "Keep the layout",
    "Призупиніть алгоритм, щоб зберегти поточне розміщення для дослідження. Якщо він уже призупинений, натисніть «Далі».",
    "Pause the algorithm to retain the current layout for exploration. If it is already paused, select Next."
   ]
  ]
 },
 {
  "title": [
   "Візуалізація вершин і ребер",
   "Node and edge visualization"
  ],
  "steps": [
   [
    "nodeScale",
    "nodeSize",
    "Масштаб вершин",
    "Node scale",
    "У налаштуваннях розгорніть «Редактор вершин» і змініть масштаб вершин бігунком. Розміри вершин залежатимуть від обраного способу врахування зв’язків.",
    "In Settings, expand Node editor and adjust the node scale. Node sizes depend on the selected method of accounting for connections."
   ],
   [
    "edgeWidth",
    "edgeSize",
    "Масштаб ребер",
    "Edge scale",
    "Розгорніть «Редактор ребер» і змініть товщину ребер. Це впливає лише на їхнє візуальне представлення.",
    "Expand Edge editor and adjust edge width. This affects only their visual appearance."
   ],
   [
    "nodeLabels",
    "nodeLabels",
    "Підписи вершин",
    "Node labels",
    "У редакторі вершин увімкніть або вимкніть підписи вершин. За потреби змініть масштаб і щільність підписів.",
    "In Node editor, enable or disable node labels. Adjust label scale and density if needed."
   ],
   [
    "edgeLabels",
    "edgeLabels",
    "Підписи ребер",
    "Edge labels",
    "У редакторі ребер увімкніть або вимкніть підписи ребер. Підписи допомагають розпізнавати назви відношень між сутностями.",
    "In Edge editor, enable or disable edge labels. Labels help identify the relationships between entities."
   ],
   [
    "weightedEdges",
    "weightedEdges",
    "Товщина ребер за вагою",
    "Edge width by weight",
    "Увімкніть «Товщина ребер за вагою». Товщина ребра відображатиме його вагу — кількість бібліографічних записів, що засвідчують відповідний зв’язок. Вимкніть цю опцію, якщо хочете представити зв’язки без масштабування за вагою.",
    "Enable Edge width by weight. Edge width will reflect its weight: the number of bibliographic records supporting the corresponding connection. Disable this option to display connections without weight-based scaling."
   ]
  ]
 },
 {
  "title": [
   "Дослідження мережі",
   "Exploring the network"
  ],
  "steps": [
   [
    "search",
    "graphSearchToggle",
    "Пошук у графі",
    "Search the graph",
    "Відкрийте пошук і введіть назву бібліографічної сутності.",
    "Open Search and enter the name of a bibliographic entity."
   ],
   [
    "searchValue",
    "searchInput",
    "Пошуковий запит",
    "Search query",
    "Введіть, наприклад, Ґадамер. Збіги відповідають вершинам поточного графа.",
    "Enter, for example, Ґадамер (Gadamer). Matches are nodes in the current graph."
   ],
   [
    "explorer",
    "graphExplorerToggle",
    "Режим дослідника",
    "Explorer mode",
    "Відкрийте режим дослідника для послідовного переходу між суміжними вершинами.",
    "Open Explorer mode to explore directly connected nodes."
   ],
   [
    "registry",
    "viewModeToggle",
    "Перехід до Реєстру",
    "Open the register",
    "Відкрийте Реєстр, щоб переглянути бібліографічні записи, на яких ґрунтується мережа.",
    "Open the register to inspect the bibliographic records underlying the network."
   ],
   [
    "graph",
    "viewModeToggle",
    "Повернення до графа",
    "Return to the graph",
    "Поверніться до графа. Вибрані записи можна виокремити на полотні.",
    "Return to the graph. Selected records can be highlighted on the canvas."
   ]
  ]
 },
 {
  "title": [
   "Вибір бібліографічних даних",
   "Selecting bibliographic data"
  ],
  "steps": [
   [
    "refresh",
    "restart",
    "Оновлення",
    "Reset layout",
    "Перед підготовкою нової мережі скиньте просторове розміщення кнопкою «Оновити», якщо алгоритм уже запускали. Якщо розміщення вже скинуто, натисніть «Далі».",
    "Before preparing a new network, reset the spatial layout if the algorithm has already been started. If it has already been reset, select Next."
   ],
   [
    "registry",
    "viewModeToggle",
    "Вибір записів",
    "Selecting records",
    "Перейдіть до Реєстру. Можете обрати будь-які записи, а не тільки наведений приклад.",
    "Open the register. You may choose any records, not just the example."
   ],
   [
    "column",
    "columnControl",
    "Вибір колонок",
    "Selecting columns",
    "У налаштуваннях Реєстру відкрийте видимість колонок і оберіть додаткову колонку. Це визначає доступні для мережування сутності.",
    "In Registry settings, open column visibility and select an additional column. This determines the entities available for network construction."
   ],
   [
    "record",
    "sampleRows",
    "Вибір рядків",
    "Selecting rows",
    "Скористайтеся фільтром у заголовку колонки автора, наприклад, для видань Ґадамера. Натискання номера рядка виокремлює відповідності в графі, але саме по собі не фільтрує мережу.",
    "Use the author column filter, for example for Gadamer’s works. Clicking a row number highlights its graph correspondences but does not filter the network by itself."
   ]
  ]
 },
 {
  "title": [
   "Схема відношень",
   "Relationship scheme"
  ],
  "steps": [
   [
    "settings",
    "settingsToggle",
    "Відкрити схему",
    "Open the scheme",
    "Відкрийте налаштування та знайдіть схему відношень.",
    "Open Settings and locate the relationship scheme."
   ],
   [
    "relation",
    "relationControl",
    "Додавання відношення",
    "Add a relationship",
    "Визначте дві сутності або класи сутностей, між якими має бути встановлено відношення.",
    "Choose two entities or classes of entities to establish a relationship."
   ]
  ]
 },
 {
  "title": [
   "Побудова мережі",
   "Constructing a network"
  ],
  "steps": [
   [
    "build",
    "buildBtn",
    "Побудувати",
    "Construct",
    "Застосуйте схему відношень і вибрані бібліографічні записи. Саме тепер визначається склад графа.",
    "Apply the relationship scheme and selected records. This determines the graph's composition."
   ],
   [
    "start",
    "transportToggle",
    "Розмістити вершини",
    "Lay out the nodes",
    "Запустіть алгоритм просторового розміщення нової мережі.",
    "Start the spatial layout algorithm for the new network."
   ]
  ]
 },
 {
  "title": [
   "Пошук шляхів",
   "Finding paths"
  ],
  "steps": [
   [
    "paths",
    "graphPathToggle",
    "Пошук шляхів",
    "Find paths",
    "Відкрийте інструмент пошуку шляхів між двома бібліографічними сутностями.",
    "Open the tool for finding paths between two bibliographic entities."
   ],
   [
    "findPath",
    "findPath",
    "Початкова та кінцева вершини",
    "Start and end nodes",
    "Задайте дві вершини та натисніть «Знайти». Результат залежатиме від схеми відношень побудованого графа.",
    "Enter two nodes and select Find. Results depend on the relationship scheme of the constructed graph."
   ]
  ]
 },
 {
  "title": [
   "Темпоральне розгортання",
   "Temporal evolution"
  ],
  "steps": [
   [
    "temporal",
    "graphTemporalToggle",
    "Темпоральне розгортання",
    "Temporal evolution",
    "Відкрийте інструмент дослідження мережі у часі.",
    "Open the tool for exploring the network over time."
   ],
   [
    "year",
    "yearControl",
    "Часовий зріз",
    "Time slice",
    "Оберіть рік або часовий інтервал. Мережа змінюється відповідно до датування записів.",
    "Select a year or time interval. The network changes according to the dating of records."
   ]
  ]
 },
 {
  "title": [
   "Експорт зображення",
   "Image export"
  ],
  "steps": [
   [
    "export",
    "exportImage",
    "Експорт зображення",
    "Export image",
    "Відкрийте налаштування експорту. Можна вибрати формат, розміри та склад зображення.",
    "Open export options. You can choose the format, dimensions and included elements."
   ]
  ]
 },
 {
  "title": [
   "Персоналізація",
   "Personalization"
  ],
  "steps": [
   [
    "settings",
    "settingsToggle",
    "Налаштування інтерфейсу",
    "Interface settings",
    "Відкрийте налаштування інтерфейсу, щоб пристосувати робоче середовище до себе.",
    "Open Interface settings to adapt the workspace to your needs."
   ],
   [
    "gearHidden",
    "gearHidden",
    "Кнопка налаштувань",
    "Settings button",
    "За бажанням приховайте шестерню. Тоді налаштування можна відкрити правим натисканням на полотно (або натисканням двома пальцями на тачпаді). У цьому самому блоці можна повернути шестерню на полотно. Якщо хочете залишити її видимою, натисніть «Далі».",
    "If you wish, hide the gear icon. You can then open Settings by right-clicking the canvas (or secondary-clicking the trackpad). Restore the gear in the same section. To keep it visible, select Next."
   ],
   [
    "toolbarPlacement",
    "toolbarPlacement",
    "Розміщення кнопок і лічильників",
    "Positioning buttons and counters",
    "На схемі розміщення виберіть кнопки або лічильники та натисніть відповідну зону. Кнопки можна розміщувати горизонтально або вертикально; лічильники залишаються горизонтальними. За бажанням розмістіть лічильники під кнопками або збоку від них.",
    "In the position diagram, choose buttons or counters and select a zone. Buttons can be arranged horizontally or vertically; counters remain horizontal. You can also place the counters below or beside the buttons."
   ],
   [
    "toolbarFunction",
    "toolbarFunction",
    "Додаткові функції",
    "Additional functions",
    "Перенесіть будь-яку непотрібну на полотні функцію до блока «Додаткові функції». Її можна повернути на полотно в будь-який момент. Схема та функціональність графа не зміняться.",
    "Move any function you do not need on the canvas into Additional functions. You can restore it to the canvas at any time. The graph and its functionality remain unchanged."
   ],
   [
    "parkDock",
    "parkDock",
    "Паркування вікон",
    "Parking windows",
    "Перетягуйте док налаштувань та відокремлені блоки за заголовками. Подвійне натискання заголовка дає змогу припаркувати вікно біля краю екрана або повернути його. Зручне розташування вікон можна налаштувати відповідно до своїх потреб. Натисніть «Далі», щоб продовжити.",
    "Drag the settings dock and detached panels by their headings. Double-click a heading to park the window at the screen edge or restore it. Arrange windows to suit your needs. Select Next to continue."
   ],
   [
    "guideDock",
    "guideDock",
    "Повернення до дока",
    "Returning to the dock",
    "Відокремлені блоки можна повернути до дока. Спробуйте на прикладі цієї інструкції: натисніть зворотну стрілку або перетягніть її заголовок на відкритий док налаштувань. Якщо інструкція вже в доці, натисніть «Далі».",
    "Detached panels can be returned to the dock. Try it with this guide: select the return arrow or drag its heading onto the open settings dock. If the guide is already docked, select Next."
   ],
   [
    "guideUndock",
    "guideUndock",
    "Відокремлення блока",
    "Detaching a panel",
    "У налаштуваннях інтерфейсу перетягніть заголовок цієї інструкції за межі дока на полотно. Так само можна відокремлювати інші підблоки налаштувань. Якщо інструкція вже на полотні, натисніть «Завершити».",
    "In Interface settings, drag this guide by its heading out of the dock onto the canvas. Other settings panels can be detached in the same way. If the guide is already on the canvas, select Finish."
   ]
  ]
 }
];
