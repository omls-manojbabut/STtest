import React from 'react';
import { fetchAllOpenCases, fetchCasesByClientId, getEmployees } from '../services/API';
import { useGlobalData } from '../services/GlobalContext';

const STATUS_COLORS = {
  Assigned: '#2f80ed',
  InProgress: '#f6bf2f',
  Completed: '#138a5d',
  Total: '#155e75',
};

const WORKFLOW_ROLES = [
  { key: 'de', label: 'Data Entry', assignee: 'de', status: 'deStatus', assignedAt: 'assignedDateDe', completedAt: 'completedDateDE', statusAliases: ['data entry', 'full data entry'] },
  { key: 'qr', label: 'Quality Review', assignee: 'qr', status: 'qrStatus', assignedAt: 'assignedDateQr', completedAt: 'completedDateQR' },
  { key: 'mr', label: 'Medical Review', assignee: 'mr', status: 'mrStatus', assignedAt: 'assignedDateMr', completedAt: 'completedDateMr' },
  { key: 'reporting', label: 'Reporting', assignee: 'reportingAssignedTo', status: 'reportingStatus', assignedAt: 'reportingAssignedAt', completedAt: 'reportingCompletedAt' },
];

const sumRows = (rows, key) => rows.reduce((total, row) => total + row[key], 0);

const normalize = (value) => value?.toString().trim().toLowerCase() || '';

const isToday = (value) => {
  if (!value) return false;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return false;
  const today = new Date();
  return date.getDate() === today.getDate()
    && date.getMonth() === today.getMonth()
    && date.getFullYear() === today.getFullYear();
};

const isRoleCaseStatus = (item, role) => {
  const status = normalize(item.caseStatus);
  const validStatuses = role.statusAliases || [normalize(role.label)];
  return validStatuses.includes(status);
};

const isOpenCase = (item) => item.isCaseOpen !== false;

const uniqueNames = (employees, cases, role) => {
  const names = new Set();
  employees
    .filter((emp) => normalize(emp.level) === normalize(role.label))
    .forEach((emp) => names.add(emp.username));
  cases
    .filter((item) => item[role.assignee])
    .forEach((item) => names.add(item[role.assignee]));
  return [...names].sort((a, b) => a.localeCompare(b));
};

const donutPoint = (percent, radius = 15.915) => {
  const angle = (percent / 100) * 360 - 90;
  const radians = (angle * Math.PI) / 180;
  return {
    x: 21 + radius * Math.cos(radians),
    y: 21 + radius * Math.sin(radians),
  };
};

const donutArc = (startPercent, endPercent) => {
  const start = donutPoint(startPercent);
  const end = donutPoint(endPercent);
  const sweep = Math.max(endPercent - startPercent, 0);
  const largeArcFlag = sweep > 50 ? 1 : 0;
  return `M ${start.x} ${start.y} A 15.915 15.915 0 ${largeArcFlag} 1 ${end.x} ${end.y}`;
};

const DonutChart = ({ assigned, inProgress, completed }) => {
  const [activeTip, setActiveTip] = React.useState(null);
  const total = assigned + inProgress + completed;
  const completedPercent = total ? Math.round((completed / total) * 100) : 0;
  const assignedPercent = total ? (assigned / total) * 100 : 0;
  const progressPercent = total ? (inProgress / total) * 100 : 0;
  const segmentGap = total ? 1.2 : 0;
  const withGap = (percent, count) => (count ? Math.max(percent - segmentGap, Math.min(percent, 1.4)) : 0);
  const completedSegment = withGap(completedPercent, completed);
  const progressSegment = withGap(progressPercent, inProgress);
  const assignedSegment = withGap(assignedPercent, assigned);
  const donutTips = {
    empty: {
      color: '#94a3b8',
      count: 0,
      label: 'No items',
      text: 'No assigned, in-progress, or completed-today items for this workflow.',
    },
    assigned: {
      color: STATUS_COLORS.Assigned,
      count: assigned,
      label: 'Assigned',
      text: 'Open cases currently assigned in this workflow.',
    },
    inProgress: {
      color: STATUS_COLORS.InProgress,
      count: inProgress,
      label: 'In progress',
      text: 'Cases currently being worked in this workflow.',
    },
    completed: {
      color: STATUS_COLORS.Completed,
      count: completed,
      label: 'Completed today',
      text: 'Cases completed today in this workflow.',
    },
  };

  const showTip = (key) => setActiveTip(donutTips[key]);

  return (
    <div
      className={`dashboard-donut ${total ? '' : 'empty'}`}
      onMouseLeave={() => setActiveTip(null)}
    >
      <svg
        viewBox="0 0 42 42"
        role="img"
        aria-label={`${completedPercent}% completed`}
      >
        <circle
          className="donut-ring"
          cx="21"
          cy="21"
          r="15.915"
          onMouseEnter={() => {
            if (!total) showTip('empty');
          }}
        />
        {completed ? <path
          className="donut-segment"
          d={donutArc(0, completedSegment)}
          stroke={STATUS_COLORS.Completed}
          onMouseEnter={() => showTip('completed')}
        /> : null}
        {inProgress ? <path
          className="donut-segment"
          d={donutArc(completedPercent, completedPercent + progressSegment)}
          stroke={STATUS_COLORS.InProgress}
          onMouseEnter={() => showTip('inProgress')}
        /> : null}
        {assigned ? <path
          className="donut-segment"
          d={donutArc(completedPercent + progressPercent, completedPercent + progressPercent + assignedSegment)}
          stroke={STATUS_COLORS.Assigned}
          onMouseEnter={() => showTip('assigned')}
        /> : null}
      </svg>
      <div className="donut-center">
        <strong>{completedPercent}%</strong>
        <span>done</span>
      </div>
      {activeTip ? (
        <div className="donut-tooltip">
          <span className="donut-tooltip-title">
            <i style={{ background: activeTip.color }} />
            {activeTip.label}
          </span>
          <strong>{activeTip.count}</strong>
          <small>{activeTip.text}</small>
        </div>
      ) : null}
    </div>
  );
};

const KpiCard = ({ label, value, helper, tone, icon, total }) => (
  <div className={`kpi-card ${tone || ''}`}>
    <div className="kpi-topline">
      <span className={`kpi-icon ${icon || 'icon-folder'}`} />
      <strong>{value}</strong>
    </div>
    <span className="kpi-label">{label}</span>
    <span className="kpi-helper">{helper}</span>
    <span className="kpi-accent-track">
      <span
        className="kpi-accent"
        style={{ width: `${Math.max(total ? Math.round((value / total) * 100) : value ? 100 : 0, value ? 8 : 0)}%` }}
      />
    </span>
  </div>
);

const InfoHint = ({ text }) => (
  <span className="info-hint" tabIndex="0" aria-label={text}>
    i
    <span className="info-tooltip" role="tooltip">{text}</span>
  </span>
);

const InsightStrip = ({ totalCases, openCaseCount, activeEmployees, pressureData, triageActive, bookInActive }) => {
  const closedCases = Math.max(totalCases - openCaseCount, 0);
  const openPerEmployee = activeEmployees ? Math.round(openCaseCount / activeEmployees) : 0;
  const bottleneck = [...pressureData].sort((a, b) => b.value - a.value)[0] || {
    color: STATUS_COLORS.Total,
    label: 'No workload',
    value: 0,
  };
  const closureRate = totalCases ? Math.round((closedCases / totalCases) * 100) : 0;
  const queueGap = Math.abs(triageActive - bookInActive);
  const queueSignal = triageActive === bookInActive
    ? { color: '#64748b', detail: 'triage and book-in are balanced', label: 'Even queue', value: triageActive }
    : triageActive > bookInActive
      ? { color: '#7c3aed', detail: `${queueGap} more than book-in`, label: 'Triage queue', value: triageActive }
      : { color: '#0f766e', detail: `${queueGap} more than triage`, label: 'Book-in queue', value: bookInActive };
  const loadTone = openPerEmployee >= 40 ? 'heavy' : openPerEmployee >= 20 ? 'watch' : 'calm';

  return (
    <section className="insight-strip">
      <div className={`insight-card load ${loadTone}`}>
        <span className="insight-label">
          Open load / person
          <InfoHint text="Open cases divided by active team members. Example: 280 open cases and 28 active employees means 10 open cases per person." />
        </span>
        <strong>{openPerEmployee}</strong>
        <small>{activeEmployees || 0} active team members</small>
      </div>
      <div className="insight-card">
        <span className="insight-label">
          Bottleneck now
          <InfoHint text="The workflow stage with the highest active workload. Example: if Intake has 4 active items and Review has 1, Intake is the current bottleneck." />
        </span>
        <strong style={{ color: bottleneck.color }}>{bottleneck.value}</strong>
        <small>{bottleneck.label} active items</small>
      </div>
      <div className="insight-card">
        <span className="insight-label">
          Queue signal
          <InfoHint text="Compares the first queue with the next review queue. Example: Intake 4 and Review 1 means Intake has 3 more active items, so work is building before Review." />
        </span>
        <strong style={{ color: queueSignal.color }}>{queueSignal.value}</strong>
        <small>{queueSignal.label}: {queueSignal.detail}</small>
      </div>
      <div className="insight-card">
        <span className="insight-label">
          Closure rate
          <InfoHint text="Closed cases divided by total cases for this client. Example: 25 closed of 100 total cases means a 25% closure rate." />
        </span>
        <strong>{closureRate}%</strong>
        <small>{closedCases} closed of {totalCases}</small>
      </div>
    </section>
  );
};

const RolePanel = ({ title, rows, onShowUsers = () => {}, usersOpen }) => {
  const assigned = sumRows(rows, 'Assigned');
  const inProgress = sumRows(rows, 'InProgress');
  const completed = sumRows(rows, 'Completed');
  const total = assigned + inProgress + completed;

  return (
    <section className="dashboard-panel role-panel">
      <div className="panel-heading">
        <div>
          <h3>{title}</h3>
          <strong className="role-total">{total}</strong>
          <p>current workflow items</p>
        </div>
        <DonutChart assigned={assigned} inProgress={inProgress} completed={completed} />
      </div>
      <div className="workflow-count-strip">
        <span className="assigned" style={{ '--metric-progress': `${total ? Math.max((assigned / total) * 100, assigned ? 8 : 0) : 0}%` }}>
          <strong>{assigned}</strong>
          <em>Total assigned</em>
        </span>
        <span className="in-progress" style={{ '--metric-progress': `${total ? Math.max((inProgress / total) * 100, inProgress ? 8 : 0) : 0}%` }}>
          <strong>{inProgress}</strong>
          <em>In progress</em>
        </span>
        <span className="completed" style={{ '--metric-progress': `${total ? Math.max((completed / total) * 100, completed ? 8 : 0) : 0}%` }}>
          <strong>{completed}</strong>
          <em>Completed today</em>
        </span>
      </div>
      <button className={`role-users-link ${usersOpen ? 'active' : ''}`} type="button" onClick={() => onShowUsers(title)}>
        {usersOpen ? 'Hide Users' : 'Show Users'}
      </button>
    </section>
  );
};

const buildRoleRows = (employees, cases, role) => {
  return uniqueNames(employees, cases, role)
    .map((name) => ({
      Name: name,
      Assigned: cases.filter((item) => item[role.assignee] === name && isOpenCase(item) && isRoleCaseStatus(item, role) && item[role.status] === 'Assigned').length,
      TodayAssigned: cases.filter((item) => item[role.assignee] === name && isToday(item[role.assignedAt])).length,
      InProgress: cases.filter((item) => item[role.assignee] === name && isOpenCase(item) && isRoleCaseStatus(item, role) && item[role.status] === 'In Progress').length,
      Completed: cases.filter((item) => item[role.assignee] === name && isToday(item[role.completedAt])).length,
    }));
};

const WorkloadSummaryTable = ({ title, rows, onClose }) => {
  const [searchText, setSearchText] = React.useState('');
  const [sortConfig, setSortConfig] = React.useState({ direction: 'asc', key: 'Name' });
  const [currentPage, setCurrentPage] = React.useState(1);
  const pageSize = 5;

  const visibleRows = React.useMemo(() => {
    const normalizedSearch = searchText.trim().toLowerCase();
    const filteredRows = normalizedSearch
      ? rows.filter((row) => (
        row.Name.toLowerCase().includes(normalizedSearch)
        || String(row.Assigned).includes(normalizedSearch)
        || String(row.TodayAssigned).includes(normalizedSearch)
        || String(row.InProgress).includes(normalizedSearch)
        || String(row.Completed).includes(normalizedSearch)
      ))
      : rows;

    return [...filteredRows].sort((a, b) => {
      const first = a[sortConfig.key];
      const second = b[sortConfig.key];
      const result = typeof first === 'string'
        ? first.localeCompare(second)
        : first - second;
      return sortConfig.direction === 'asc' ? result : -result;
    });
  }, [rows, searchText, sortConfig]);

  React.useEffect(() => {
    setCurrentPage(1);
  }, [searchText, title]);

  const assigned = sumRows(visibleRows, 'Assigned');
  const todayAssigned = sumRows(visibleRows, 'TodayAssigned');
  const inProgress = sumRows(visibleRows, 'InProgress');
  const completed = sumRows(visibleRows, 'Completed');
  const total = assigned + inProgress + completed;
  const totalPages = Math.max(Math.ceil(visibleRows.length / pageSize), 1);
  const safePage = Math.min(currentPage, totalPages);
  const firstRow = visibleRows.length ? ((safePage - 1) * pageSize) + 1 : 0;
  const lastRow = Math.min(safePage * pageSize, visibleRows.length);
  const pagedRows = visibleRows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const sortLabel = (key) => (sortConfig.key === key ? (sortConfig.direction === 'asc' ? 'up' : 'down') : '');
  const handleSort = (key) => {
    setSortConfig((current) => ({
      direction: current.key === key && current.direction === 'asc' ? 'desc' : 'asc',
      key,
    }));
  };

  return (
    <section className="summary-table-card">
      <div className="summary-table-title">
        <h3>
          <span>{title}</span>
          <strong>{total}</strong>
          <span>Users</span>
        </h3>
        <div className="summary-title-actions">
          {onClose ? (
            <button className="widget-users-close" type="button" onClick={onClose} aria-label="Close users grid">
              X
            </button>
          ) : null}
        </div>
      </div>
      <div className="summary-table-tools">
        <input
          aria-label={`Search ${title} users`}
          className="summary-search"
          onChange={(event) => setSearchText(event.target.value)}
          placeholder="Search users..."
          type="search"
          value={searchText}
        />
      </div>
      <div className="summary-table-wrap">
        <table className="summary-table">
          <thead>
            <tr>
              <th><button className={sortLabel('Name')} type="button" onClick={() => handleSort('Name')}>Name</button></th>
              <th><button className={sortLabel('Assigned')} type="button" onClick={() => handleSort('Assigned')}>Assigned</button></th>
              <th><button className={sortLabel('TodayAssigned')} type="button" onClick={() => handleSort('TodayAssigned')}>Assigned Today</button></th>
              <th><button className={sortLabel('InProgress')} type="button" onClick={() => handleSort('InProgress')}>In Progress</button></th>
              <th><button className={sortLabel('Completed')} type="button" onClick={() => handleSort('Completed')}>Completed</button></th>
            </tr>
          </thead>
          <tbody>
            {pagedRows.length ? pagedRows.map((row) => (
              <tr key={`${title}-${row.Name}`}>
                <td>{row.Name}</td>
                <td>{row.Assigned}</td>
                <td>{row.TodayAssigned}</td>
                <td>{row.InProgress}</td>
                <td>{row.Completed}</td>
              </tr>
            )) : (
              <tr>
                <td colSpan="5" className="summary-empty">No matching users</td>
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <td>Total</td>
              <td>{assigned}</td>
              <td>{todayAssigned}</td>
              <td>{inProgress}</td>
              <td>{completed}</td>
            </tr>
          </tfoot>
        </table>
      </div>
      {visibleRows.length > pageSize ? (
        <div className="summary-pagination">
          <span>Showing {firstRow} to {lastRow} of {visibleRows.length} entries</span>
          <div>
            <button type="button" disabled={safePage === 1} onClick={() => setCurrentPage((page) => Math.max(page - 1, 1))}>
              Prev
            </button>
            <strong>{safePage}</strong>
            <button type="button" disabled={safePage === totalPages} onClick={() => setCurrentPage((page) => Math.min(page + 1, totalPages))}>
              Next
            </button>
          </div>
        </div>
      ) : null}
    </section>
  );
};

const WorkloadWidgets = ({ children, tables, userMode }) => {
  const [selectedUsersRole, setSelectedUsersRole] = React.useState(null);
  const selectedTable = tables.find((table) => table.title === selectedUsersRole);
  const childrenWithUserActions = React.Children.map(children, (child) => (
    React.isValidElement(child)
      ? React.cloneElement(child, {
        onShowUsers: (title) => setSelectedUsersRole((current) => (current === title ? null : title)),
        usersOpen: selectedUsersRole === child.props.title,
      })
      : child
  ));

  return (
    <section className="widgets-section">
      <div className="summary-section-heading">
        <div>
          <span className="eyebrow">{userMode ? 'My Work' : 'Team'}</span>
          <h3>{userMode ? 'My Workload Snapshot' : 'Workflow Performance'}</h3>
        </div>
        <p>{userMode ? 'Open the user grid from your widget.' : 'Open the user grid from any role widget.'}</p>
      </div>
      <div className={`dashboard-grid workflow-widget-grid ${userMode ? 'user-dashboard-grid' : ''}`}>
        {childrenWithUserActions}
      </div>
      {selectedTable ? (
        <div className="widget-users-section">
          <div className="summary-table-grid">
            <WorkloadSummaryTable
              title={selectedTable.title}
              rows={selectedTable.rows}
              onClose={() => setSelectedUsersRole(null)}
            />
          </div>
        </div>
      ) : null}
    </section>
  );
};

const Dashboard = () => {
  const {
    currentClientId,
    isAdmin,
    isManager,
    user,
    hasBookInFeature,
    hasTriageFeature,
  } = useGlobalData();
  const [cases, setCases] = React.useState([]);
  const [allCases, setAllCases] = React.useState([]);
  const [employees, setEmployees] = React.useState([]);
  const [loading, setLoading] = React.useState(false);

  const fetchDashboard = React.useCallback(async () => {
    if (!currentClientId) return;
    setLoading(true);
    try {
      const [allOpenCases, allClientCases, allEmployees] = await Promise.all([
        fetchAllOpenCases(true, currentClientId),
        fetchCasesByClientId(currentClientId),
        getEmployees(),
      ]);
      setCases(allOpenCases || []);
      setAllCases(allClientCases || []);
      setEmployees((allEmployees || []).filter((emp) => emp.projectId.toString() === currentClientId.toString()));
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      setCases([]);
      setAllCases([]);
      setEmployees([]);
    } finally {
      setLoading(false);
    }
  }, [currentClientId]);

  React.useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const isAdminOrManager = isAdmin || isManager;
  const hasIntakeReviewFlow = hasBookInFeature && hasTriageFeature;
  const bookInTitle = hasIntakeReviewFlow ? 'Intake & Assessment' : 'Book In';
  const triageTitle = hasIntakeReviewFlow ? 'Review' : 'Triage';
  const roleRows = WORKFLOW_ROLES.map((role) => ({
    ...role,
    rows: buildRoleRows(employees, allCases, role),
  }));

  const triageRows = hasTriageFeature
    ? [...new Set([
      ...employees.filter((emp) => emp.assignTriage).map((emp) => emp.username),
      ...allCases.filter((item) => item.triageAssignedTo).map((item) => item.triageAssignedTo),
    ])]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({
        Name: name,
        Assigned: allCases.filter((item) => item.triageAssignedTo === name && isOpenCase(item) && (normalize(item.caseStatus).includes('triage') || normalize(item.caseStatus) === 'review') && item.triageStatus === 'Assigned').length,
        TodayAssigned: allCases.filter((item) => item.triageAssignedTo === name && isToday(item.triageAssignedAt)).length,
        InProgress: allCases.filter((item) => item.triageAssignedTo === name && isOpenCase(item) && (normalize(item.caseStatus).includes('triage') || normalize(item.caseStatus) === 'review') && item.triageStatus === 'In Progress').length,
        Completed: allCases.filter((item) => item.triageAssignedTo === name && isToday(item.triageCompletedAt)).length,
      }))
    : [];

  const bookInRows = hasBookInFeature
    ? [...new Set([
      ...employees.filter((emp) => normalize(emp.level) === 'book in/xml' || normalize(emp.level) === 'book in/non-xml').map((emp) => emp.username),
      ...allCases.filter((item) => item.bookInAssignedTo).map((item) => item.bookInAssignedTo),
    ])]
      .sort((a, b) => a.localeCompare(b))
      .map((name) => ({
        Name: name,
        Assigned: allCases.filter((item) => item.bookInAssignedTo === name && isOpenCase(item) && ['bookin', 'intake and assessment'].includes(normalize(item.caseStatus)) && item.bookInWorkStatus === 'Assigned').length,
        TodayAssigned: allCases.filter((item) => item.bookInAssignedTo === name && isToday(item.bookInAssignedDate)).length,
        InProgress: allCases.filter((item) => item.bookInAssignedTo === name && isOpenCase(item) && ['bookin', 'intake and assessment'].includes(normalize(item.caseStatus)) && item.bookInWorkStatus === 'In Progress').length,
        Completed: allCases.filter((item) => item.bookInAssignedTo === name && isToday(item.bookInCompletedAt)).length,
      }))
    : [];

  const allRows = [
    ...bookInRows,
    ...triageRows,
    ...roleRows.flatMap((role) => role.rows),
  ];

  const openCaseCount = cases.length;
  const totalCases = allCases.length;
  const activeEmployees = employees.filter((emp) => !emp.onLeave).length;

  const workflowChartData = [
    ...(hasBookInFeature ? [{
      label: bookInTitle,
      value: sumRows(bookInRows, 'Assigned') + sumRows(bookInRows, 'InProgress'),
      color: '#0f766e',
    }] : []),
    ...(hasTriageFeature ? [{
      label: triageTitle,
      value: sumRows(triageRows, 'Assigned') + sumRows(triageRows, 'InProgress'),
      color: '#7c3aed',
    }] : []),
    ...roleRows.map((role) => ({
      label: role.label,
      value: role.rows.reduce((total, row) => total + row.Assigned + row.InProgress, 0),
      color: role.key === 'de' ? '#2f80ed' : role.key === 'qr' ? '#138a5d' : role.key === 'mr' ? '#b7791f' : '#c73e4a',
    })),
  ];
  const triageActive = sumRows(triageRows, 'Assigned') + sumRows(triageRows, 'InProgress');
  const bookInActive = sumRows(bookInRows, 'Assigned') + sumRows(bookInRows, 'InProgress');

  const userRows = React.useMemo(() => {
    if (!user) return [];
    const username = user.username;
    const role = WORKFLOW_ROLES.find((item) => normalize(item.label) === normalize(user.level));
    const workflowRow = role ? {
      Name: username,
      Assigned: allCases.filter((item) => item[role.assignee] === username && isOpenCase(item) && isRoleCaseStatus(item, role) && item[role.status] === 'Assigned').length,
      TodayAssigned: allCases.filter((item) => item[role.assignee] === username && isToday(item[role.assignedAt])).length,
      InProgress: allCases.filter((item) => item[role.assignee] === username && isOpenCase(item) && isRoleCaseStatus(item, role) && item[role.status] === 'In Progress').length,
      Completed: allCases.filter((item) => item[role.assignee] === username && isToday(item[role.completedAt])).length,
    } : null;
    const triageRow = user.assignTriage ? {
      Name: username,
      Assigned: allCases.filter((item) => item.triageAssignedTo === username && isOpenCase(item) && (normalize(item.caseStatus).includes('triage') || normalize(item.caseStatus) === 'review') && item.triageStatus === 'Assigned').length,
      TodayAssigned: allCases.filter((item) => item.triageAssignedTo === username && isToday(item.triageAssignedAt)).length,
      InProgress: allCases.filter((item) => item.triageAssignedTo === username && isOpenCase(item) && (normalize(item.caseStatus).includes('triage') || normalize(item.caseStatus) === 'review') && item.triageStatus === 'In Progress').length,
      Completed: allCases.filter((item) => item.triageAssignedTo === username && isToday(item.triageCompletedAt)).length,
    } : null;
    const bookInRow = normalize(user.level).startsWith('book in') ? {
      Name: username,
      Assigned: allCases.filter((item) => item.bookInAssignedTo === username && isOpenCase(item) && ['bookin', 'intake and assessment'].includes(normalize(item.caseStatus)) && item.bookInWorkStatus === 'Assigned').length,
      TodayAssigned: allCases.filter((item) => item.bookInAssignedTo === username && isToday(item.bookInAssignedDate)).length,
      InProgress: allCases.filter((item) => item.bookInAssignedTo === username && isOpenCase(item) && ['bookin', 'intake and assessment'].includes(normalize(item.caseStatus)) && item.bookInWorkStatus === 'In Progress').length,
      Completed: allCases.filter((item) => item.bookInAssignedTo === username && isToday(item.bookInCompletedAt)).length,
    } : null;
    return [bookInRow, triageRow, workflowRow].filter(Boolean);
  }, [allCases, user]);

  const visibleRows = isAdminOrManager ? allRows : userRows;
  const visibleAssigned = sumRows(visibleRows, 'Assigned');
  const visibleTodayAssigned = sumRows(visibleRows, 'TodayAssigned');
  const visibleProgress = sumRows(visibleRows, 'InProgress');
  const visibleCompleted = sumRows(visibleRows, 'Completed');
  const visibleTotal = visibleAssigned + visibleProgress + visibleCompleted;
  const summaryTables = isAdminOrManager
    ? [
      ...(hasBookInFeature ? [{ title: bookInTitle, rows: bookInRows }] : []),
      ...(hasTriageFeature ? [{ title: triageTitle, rows: triageRows }] : []),
      ...roleRows.map((role) => ({ title: role.label, rows: role.rows })),
    ]
    : [{ title: user?.level || 'My Work', rows: userRows }];

  return (
    <div className="smart-dashboard">
      <section className="dashboard-hero">
        <div>
          <span className="eyebrow">{isAdminOrManager ? 'Team Overview' : 'My Workbench'}</span>
          <h2>{isAdminOrManager ? 'Operational Snapshot' : `Welcome back, ${user?.username || 'User'}`}</h2>
          <p>{isAdminOrManager ? 'Open cases, workload balance, and movement by function.' : 'Your assigned work and triage visibility in one place.'}</p>
        </div>
        <button className="btn btn-light" onClick={fetchDashboard} disabled={loading}>
          {loading ? 'Refreshing...' : 'Refresh'}
        </button>
      </section>

      <section className="kpi-grid">
        <KpiCard label={isAdminOrManager ? 'Total Cases' : 'My Total Work'} value={isAdminOrManager ? totalCases : visibleTotal} helper={isAdminOrManager ? 'for this team' : 'assigned to you'} tone="primary" icon="icon-folder" total={isAdminOrManager ? totalCases : visibleTotal} />
        <KpiCard label={isAdminOrManager ? 'Open Cases' : 'My Work Items'} value={isAdminOrManager ? openCaseCount : visibleTotal} helper="currently visible" icon="icon-monitor" total={isAdminOrManager ? totalCases : visibleTotal} />
        <KpiCard label="Assigned" value={visibleAssigned} helper="currently assigned" icon="icon-clipboard" total={visibleTotal} />
        <KpiCard label="Assigned Today" value={visibleTodayAssigned} helper="new assignments today" icon="icon-clipboard" total={visibleTotal} />
        <KpiCard label="In Progress" value={visibleProgress} helper="being worked now" tone="warning" icon="icon-document" total={visibleTotal} />
        <KpiCard label="Completed" value={visibleCompleted} helper="completed today" tone="success" icon="icon-checklist" total={visibleTotal} />
        {isAdminOrManager ? <KpiCard label="Active Employees" value={activeEmployees} helper={`${employees.length} total members`} icon="icon-user" total={employees.length} /> : null}
      </section>

      <InsightStrip
        totalCases={isAdminOrManager ? totalCases : visibleTotal}
        openCaseCount={isAdminOrManager ? openCaseCount : visibleTotal}
        activeEmployees={isAdminOrManager ? activeEmployees : 1}
        pressureData={workflowChartData}
        triageActive={triageActive}
        bookInActive={bookInActive}
      />

      {isAdminOrManager ? (
        <WorkloadWidgets tables={summaryTables}>
          {hasBookInFeature ? <RolePanel title={bookInTitle} rows={bookInRows} /> : null}
          {hasTriageFeature ? <RolePanel title={triageTitle} rows={triageRows} /> : null}
          {roleRows.map((role) => <RolePanel key={role.key} title={role.label} rows={role.rows} />)}
        </WorkloadWidgets>
      ) : (
        <WorkloadWidgets tables={summaryTables} userMode>
          <RolePanel title={user?.level || 'My Work'} rows={userRows} />
        </WorkloadWidgets>
      )}
    </div>
  );
};

export default Dashboard;
