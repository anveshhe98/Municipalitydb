// frontend/main.js
const API_BASE = "http://localhost:4000/api";
const app = document.getElementById("app");

/* ======================= UTILITIES ======================= */

const $ = (s, r = document) => r.querySelector(s);
const $all = (s, r = document) => [...r.querySelectorAll(s)];

async function fetchJSON(path, opts = {}) {
    const res = await fetch(API_BASE + path, opts);
    if (!res.ok) {
        let msg = res.statusText;
        try {
            const j = await res.json();
            msg = j?.error || j?.message || msg;
        } catch (_) {}
        throw new Error(msg);
    }
    const txt = await res.text();
    return txt ? JSON.parse(txt) : null;
}

function escape(s) {
    return String(s ?? "").replace(/[&<>"'`]/g, (c) =>
        ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;", "`": "&#96;" }[c])
    );
}

function formatIndia(dt) {
    if (!dt) return "";
    const d = new Date(dt);
    if (isNaN(d)) return dt;

    return d.toLocaleString("en-IN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
    });
}

function toLocalValue(dt) {
    if (!dt) return "";
    return dt.replace(" ", "T").substring(0, 16);
}

/* ======================= NAVIGATION ====================== */

function setupNav() {
    $all(".nav-btn").forEach((btn) =>
        btn.addEventListener("click", () => {
            $all(".nav-btn").forEach((b) => b.classList.remove("active"));
            btn.classList.add("active");
            showView(btn.dataset.view);
        })
    );
}

function showView(v) {
    const views = {
        departments: renderDepartments,
        employees: renderEmployees,
        vehicles: renderVehicles,
        projects: renderProjects,
        contractors: renderContractors,
        wards: renderWards,
        assignments: renderAssignments,
    };

    (views[v] || views["departments"])();
}

/* ==========================================================
   DEPARTMENTS (Horizontal Cards)
   ========================================================== */
async function renderDepartments() {
    app.innerHTML = `
        <div class="card">
            <h2>Departments</h2>
            <div id="dept-edit" class="card" style="margin-top:12px"></div>
            <div id="dept-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderDeptForm();
    loadDepartments();
}

function renderDeptForm(d = null) {
    $("#dept-edit").innerHTML = `
        <form id="form-dept">
            <div class="form-row">
                <div class="field"><label>Name</label>
                    <input name="name" required value="${d ? escape(d.name) : ""}">
                </div>
                <div class="field"><label>Code</label>
                    <input name="code" value="${d ? escape(d.code) : ""}">
                </div>
            </div>
            <div class="field" style="margin-top:10px">
                <label>Description</label>
                <textarea name="description">${d ? escape(d.description) : ""}</textarea>
            </div>
            <button class="btn primary" style="margin-top:10px">
                ${d ? "Update" : "Add"} Department
            </button>
            ${d ? `<button class="btn ghost" id="cancel-dept" type="button">Cancel</button>` : ""}
        </form>
    `;

    $("#form-dept").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;

        const payload = {
            name: f.name.value,
            code: f.code.value,
            description: f.description.value,
        };

        try {
            if (d) await fetchJSON(`/departments/${d.id}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
            else await fetchJSON("/departments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });

            renderDeptForm();
            loadDepartments();
        } catch (err) {
            alert(err.message);
        }
    };

    const c = $("#cancel-dept");
    if (c) c.onclick = () => renderDeptForm();
}

async function loadDepartments() {
    const container = $("#dept-list");
    container.innerHTML = `<div class="kv">Loading…</div>`;

    try {
        const list = await fetchJSON("/departments");

        container.innerHTML = list
            .map(
                (d) => `
        <div class="horizontal-item">
            <h3>${escape(d.name)}</h3>
            <div class="muted">Code: ${escape(d.code || "")}</div>
            <p style="margin-top:6px">${escape(d.description || "No description")}</p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="showDepartmentEmployees(${d.id})">Employees</button>
                <button class="btn ghost" onclick="editDepartment(${d.id})">Edit</button>
                <button class="btn" onclick="deleteDepartment(${d.id})">Delete</button>
            </div>
        </div>`
            )
            .join("");
    } catch (err) {
        container.innerHTML = `<div class="kv">${escape(err.message)}</div>`;
    }
}

async function editDepartment(id) {
    const list = await fetchJSON("/departments");
    const d = list.find((x) => x.id == id);
    if (!d) return alert("Not found");
    renderDeptForm(d);
}

async function deleteDepartment(id) {
    if (!confirm("Delete?")) return;
    await fetchJSON(`/departments/${id}`, { method: "DELETE" });
    loadDepartments();
}

/* ==========================================================
   DEPARTMENT → EMPLOYEES (Dark Cards)
   ========================================================== */

async function showDepartmentEmployees(deptId) {
    app.innerHTML = `
        <div class="card">
            <button class="btn ghost" onclick="renderDepartments()">← Back</button>
            <h2 style="margin-top:10px">Employees</h2>
            <div id="dept-emp-list" class="horizontal-list"></div>
        </div>
    `;

    const box = $("#dept-emp-list");
    box.innerHTML = "Loading…";

    const list = await fetchJSON(`/employees?department_id=${deptId}`);

    if (!list.length) {
        box.innerHTML = `<div class="kv">No employees</div>`;
        return;
    }

    box.innerHTML = list
        .map(
            (e) => `
        <div class="horizontal-item emp-dark-card">
            <h3>${escape(e.full_name)}</h3>
            <div class="muted">${escape(e.designation || "")}</div>

            <p style="margin-top:6px">
                Phone: ${escape(e.phone || "—")}<br>
                Email: ${escape(e.email || "—")}<br>
                Maintains: ${escape(e.ward_name || e.maintained_ward_name || "—")}
            </p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editEmployee(${e.id})">Edit</button>
                <button class="btn" onclick="deleteEmployee(${e.id}, ${deptId})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function deleteEmployee(id, deptId = null) {
    if (!confirm("Delete employee?")) return;
    await fetchJSON(`/employees/${id}`, { method: "DELETE" });
    deptId ? showDepartmentEmployees(deptId) : loadEmployees();
}

/* ==========================================================
   EMPLOYEES (Horizontal Cards)
   ========================================================== */

async function renderEmployees() {
    app.innerHTML = `
        <div class="card">
            <h2>Employees</h2>
            <div id="emp-edit" class="card" style="margin-top:12px"></div>
            <div id="emp-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderEmployeeForm();
    loadEmployees();
}

async function renderEmployeeForm(e = null) {
    const depts = await fetchJSON("/departments");
    const wards = await fetchJSON("/wards");

    $("#emp-edit").innerHTML = `
        <form id="form-emp">
            <div class="form-row">
                <div class="field">
                    <label>Name</label>
                    <input name="full_name" required value="${e ? escape(e.full_name) : ""}">
                </div>
                <div class="field">
                    <label>Gender</label>
                    <select name="gender">
                        <option ${e?.gender === "Male" ? "selected" : ""}>Male</option>
                        <option ${e?.gender === "Female" ? "selected" : ""}>Female</option>
                        <option ${e?.gender === "Other" ? "selected" : ""}>Other</option>
                    </select>
                </div>
            </div>

            <div class="form-row" style="margin-top:8px">
                <div class="field">
                    <label>Phone</label>
                    <input name="phone" value="${e ? escape(e.phone) : ""}">
                </div>
                <div class="field">
                    <label>Email</label>
                    <input name="email" value="${e ? escape(e.email) : ""}">
                </div>
            </div>

            <div class="form-row" style="margin-top:8px">
                <div class="field">
                    <label>Department</label>

                    <select name="department_id">
                        <option value="">-- none --</option>
                        ${depts
                            .map(
                                (d) =>
                                    `<option value="${d.id}" ${
                                        e?.department_id == d.id ? "selected" : ""
                                    }>${escape(d.name)}</option>`
                            )
                            .join("")}
                    </select>
                </div>
                <div class="field">
                    <label>Designation</label>
                    <input name="designation" value="${e ? escape(e.designation) : ""}">
                </div>
            </div>

            <div class="form-row" style="margin-top:8px">
                <div class="field">
                    <label>Maintained Ward</label>
                    <select name="maintained_ward_id">
                        <option value="">-- none --</option>
                        ${wards.map(w => `<option value="${w.id}" ${e?.maintained_ward_id == w.id ? "selected" : ""}>${escape(w.name)}</option>`).join("")}
                    </select>
                </div>

                <div class="field">
                    <label>Address</label>
                    <textarea name="address">${e ? escape(e.address) : ""}</textarea>
                </div>
            </div>

            <button class="btn primary" style="margin-top:10px">${e ? "Update Employee" : "Add Employee"}</button>

            ${e ? `<button class="btn ghost" id="cancel-emp" type="button">Cancel</button>` : ""}
        </form>
    `;

    $("#form-emp").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target;

        const payload = {
            full_name: f.full_name.value,
            gender: f.gender.value,
            phone: f.phone.value,
            email: f.email.value,
            address: f.address.value,
            department_id: f.department_id.value || null,
            designation: f.designation.value,
            maintained_ward_id: f.maintained_ward_id.value || null
        };

        try {
            if (e) {
                await fetchJSON(`/employees/${e.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
            } else {
                await fetchJSON("/employees", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
            }

            renderEmployeeForm();
            loadEmployees();
        } catch (err) {
            alert(err.message);
        }
    };

    const cancel = $("#cancel-emp");
    if (cancel) cancel.onclick = () => renderEmployeeForm();
}

async function loadEmployees() {
    const el = $("#emp-list");
    el.innerHTML = "Loading…";

    const list = await fetchJSON("/employees");

    if (!list.length) {
        el.innerHTML = `<div class="kv">No employees.</div>`;
        return;
    }

    el.innerHTML = list
        .map(
            (r) => `
        <div class="horizontal-item">
            <h3>${escape(r.full_name)}</h3>
            <div class="muted">${escape(r.designation || "")}</div>

            <p style="margin-top:6px">
                Phone: ${escape(r.phone || "—")}<br>
                Email: ${escape(r.email || "—")}<br>
                Dept: ${escape(r.department_name || "—")}<br>
                Maintains: ${escape(r.ward_name || r.maintained_ward_name || "—")}
            </p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editEmployee(${r.id})">Edit</button>
                <button class="btn" onclick="deleteEmployee(${r.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editEmployee(id) {
    const rows = await fetchJSON("/employees");
    const e = rows.find((x) => x.id == id);
    if (!e) return alert("Not found");
    renderEmployeeForm(e);
}

/* ==========================================================
   VEHICLES — Horizontal Cards
   ========================================================== */

async function renderVehicles() {
    app.innerHTML = `
        <div class="card">
            <h2>Vehicles</h2>
            <div id="veh-edit" class="card" style="margin-top:12px"></div>
            <div id="veh-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderVehForm();
    loadVehicles();
}

async function renderVehForm(v = null) {
    const depts = await fetchJSON("/departments");

    $("#veh-edit").innerHTML = `
        <form id="form-veh">
            <div class="form-row">
                <div class="field"><label>Registration #</label>
                    <input name="registration_number" required value="${v ? escape(v.registration_number) : ""}">
                </div>
                <div class="field"><label>Type</label>
                    <input name="type" value="${v ? escape(v.type) : ""}">
                </div>
            </div>

            <div class="form-row" style="margin-top:8px">
                <div class="field"><label>Model</label>
                    <input name="model" value="${v ? escape(v.model) : ""}">
                </div>
                <div class="field"><label>Capacity</label>
                    <input name="capacity" value="${v ? escape(v.capacity) : ""}">
                </div>
            </div>

            <div class="field" style="margin-top:8px">
                <label>Department</label>
                <select name="assigned_department_id">
                    <option value="">-- none --</option>
                    ${depts.map((d) => `<option value="${d.id}" ${v?.assigned_department_id == d.id ? "selected" : ""}>${escape(d.name)}</option>`).join("")}
                </select>
            </div>

            <button class="btn primary" style="margin-top:10px">${v ? "Update" : "Add"} Vehicle</button>
            ${v ? `<button class="btn ghost" id="cancel-veh" type="button">Cancel</button>` : ""}
        </form>
    `;

    $("#form-veh").onsubmit = async (e) => {
        e.preventDefault();
        const f = e.target;

        const payload = {
            registration_number: f.registration_number.value,
            type: f.type.value,
            model: f.model.value,
            capacity: f.capacity.value,
            assigned_department_id: f.assigned_department_id.value || null,
        };

        if (v) {
            await fetchJSON(`/vehicles/${v.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        } else {
            await fetchJSON("/vehicles", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        }

        renderVehForm();
        loadVehicles();
    };

    const cancel = $("#cancel-veh");
    if (cancel) cancel.onclick = () => renderVehForm();
}

async function loadVehicles() {
    const el = $("#veh-list");
    el.innerHTML = "Loading…";

    const list = await fetchJSON("/vehicles");

    el.innerHTML = list
        .map(
            (v) => `
        <div class="horizontal-item">
            <h3>${escape(v.registration_number)}</h3>
            <div class="badge">${escape(v.type)}</div>

            <p style="margin-top:6px">
                Model: ${escape(v.model || "—")}<br>
                Capacity: ${escape(v.capacity || "—")}<br>
                Dept: ${escape(v.department_name || "—")}
            </p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editVehicle(${v.id})">Edit</button>
                <button class="btn" onclick="deleteVehicle(${v.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editVehicle(id) {
    const list = await fetchJSON("/vehicles");
    const v = list.find((x) => x.id == id);
    if (!v) return alert("Not found");
    renderVehForm(v);
}

async function deleteVehicle(id) {
    if (!confirm("Delete vehicle?")) return;
    await fetchJSON(`/vehicles/${id}`, { method: "DELETE" });
    loadVehicles();
}

/* ==========================================================
   PROJECTS — Horizontal Cards
   ========================================================== */

async function renderProjects() {
    app.innerHTML = `
        <div class="card">
            <h2>Projects</h2>
            <div id="proj-edit" class="card" style="margin-top:12px"></div>
            <div id="proj-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderProjectForm();
    loadProjects();
}

async function renderProjectForm(p = null) {
    const depts = await fetchJSON("/departments");

    $("#proj-edit").innerHTML = `
    <form id="form-proj">
        <div class="form-row">
            <div class="field"><label>Title</label>
                <input name="title" required value="${p ? escape(p.title) : ""}">
            </div>
            <div class="field"><label>Type</label>
                <input name="type" value="${p ? escape(p.type) : ""}">
            </div>
        </div>

        <div class="field" style="margin-top:8px">
            <label>Description</label>
            <textarea name="description">${p ? escape(p.description) : ""}</textarea>
        </div>

        <div class="form-row" style="margin-top:8px">
            <div class="field"><label>Budget</label>
                <input name="budget" type="number" value="${p ? escape(p.budget) : ""}">
            </div>

            <div class="field"><label>Lead Department</label>
                <select name="lead_department_id">
                    <option value="">-- none --</option>
                    ${depts.map((d) => `<option value="${d.id}" ${p?.lead_department_id == d.id ? "selected" : ""}>${escape(d.name)}</option>`).join("")}
                </select>
            </div>
        </div>

        <button class="btn primary" style="margin-top:10px">${p ? "Update" : "Add"} Project</button>
        ${p ? `<button class="btn ghost" id="cancel-proj" type="button">Cancel</button>` : ""}
    </form>
    `;

    $("#form-proj").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target;

        const payload = {
            title: f.title.value,
            type: f.type.value,
            description: f.description.value,
            budget: Number(f.budget.value),
            lead_department_id: f.lead_department_id.value || null,
        };

        if (p) {
            await fetchJSON(`/projects/${p.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        } else {
            await fetchJSON("/projects", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        }

        renderProjectForm();
        loadProjects();
    };

    const cancel = $("#cancel-proj");
    if (cancel) cancel.onclick = () => renderProjectForm();
}

async function loadProjects() {
    const el = $("#proj-list");
    el.innerHTML = "Loading…";

    const list = await fetchJSON("/projects");

    el.innerHTML = list
        .map(
            (r) => `
        <div class="horizontal-item">
            <h3>${escape(r.title)}</h3>
            <div class="badge">${escape(r.type)}</div>

            <p style="margin-top:6px">
                Dept: ${escape(r.lead_department || "—")}<br>
                Budget: ₹${escape(r.budget || "0")}
            </p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editProject(${r.id})">Edit</button>
                <button class="btn" onclick="deleteProject(${r.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editProject(id) {
    const rows = await fetchJSON("/projects");
    const p = rows.find((x) => x.id == id);
    if (!p) return alert("Not found");
    renderProjectForm(p);
}

async function deleteProject(id) {
    if (!confirm("Delete project?")) return;
    await fetchJSON(`/projects/${id}`, { method: "DELETE" });
    loadProjects();
}

/* ==========================================================
   CONTRACTORS — Horizontal Cards (updated: project link)
   ========================================================== */

async function renderContractors() {
    app.innerHTML = `
        <div class="card">
            <h2>Contractors</h2>
            <div id="con-edit" class="card" style="margin-top:12px"></div>
            <div id="con-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderContractorForm();
    loadContractors();
}

async function renderContractorForm(c = null) {
    const projects = await fetchJSON("/projects");

    $("#con-edit").innerHTML = `
    <form id="form-con">
        <div class="form-row">
            <div class="field"><label>Name</label>
                <input name="name" required value="${c ? escape(c.name) : ""}">
            </div>
            <div class="field"><label>Company</label>
                <input name="company_name" value="${c ? escape(c.company_name) : ""}">
            </div>
        </div>

        <div class="form-row" style="margin-top:8px">
            <div class="field"><label>Phone</label>
                <input name="contact_phone" value="${c ? escape(c.contact_phone) : ""}">
            </div>
            <div class="field"><label>Email</label>
                <input name="contact_email" value="${c ? escape(c.contact_email) : ""}">
            </div>
        </div>

        <div class="field" style="margin-top:8px"><label>Specialty</label>
            <input name="specialty" value="${c ? escape(c.specialty) : ""}">
        </div>

        <div class="field" style="margin-top:8px">
            <label>Project (must undertake one)</label>
            <select name="project_id" required>
                <option value="">-- Select Project --</option>
                ${projects.map(p =>
                    `<option value="${p.id}" ${c?.project_id == p.id ? "selected" : ""}>${escape(p.title)}</option>`
                ).join("")}
            </select>
        </div>

        <button class="btn primary" style="margin-top:10px">${c ? "Update" : "Add"} Contractor</button>
        ${c ? `<button class="btn ghost" id="cancel-con" type="button">Cancel</button>` : ""}
    </form>
    `;

    $("#form-con").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target;

        const payload = {
            name: f.name.value,
            company_name: f.company_name.value,
            contact_phone: f.contact_phone.value,
            contact_email: f.contact_email.value,
            specialty: f.specialty.value,
            project_id: f.project_id.value || null
        };

        try {
            if (c) {
                await fetchJSON(`/contractors/${c.id}`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
            } else {
                await fetchJSON("/contractors", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(payload),
                });
            }

            renderContractorForm();
            loadContractors();
        } catch (err) {
            alert(err.message);
        }
    };

    const cancel = $("#cancel-con");
    if (cancel) cancel.onclick = () => renderContractorForm();
}

async function loadContractors() {
    const el = $("#con-list");
    el.innerHTML = "Loading…";

    const rows = await fetchJSON("/contractors");

    el.innerHTML = rows
        .map(
            (r) => `
        <div class="horizontal-item">
            <h3>${escape(r.name)}</h3>
            <div class="muted">${escape(r.company_name)}</div>

            <p style="margin-top:6px">
                Phone: ${escape(r.contact_phone || "—")}<br>
                Email: ${escape(r.contact_email || "—")}<br>
                Specialty: ${escape(r.specialty || "—")}<br>
                Project: ${escape(r.project_title || r.project_name || "—")}
            </p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editContractor(${r.id})">Edit</button>
                <button class="btn" onclick="deleteContractor(${r.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editContractor(id) {
    const rows = await fetchJSON("/contractors");
    const c = rows.find((x) => x.id == id);
    if (!c) return alert("Not found");
    renderContractorForm(c);
}

async function deleteContractor(id) {
    if (!confirm("Delete?")) return;
    try {
        await fetchJSON(`/contractors/${id}`, { method: "DELETE" });
        loadContractors();
    } catch (err) {
        alert(err.message);
    }
}

/* ==========================================================
   WARDS — Horizontal Cards
   ========================================================== */

async function renderWards() {
    app.innerHTML = `
        <div class="card">
            <h2>Wards</h2>
            <div id="ward-edit" class="card" style="margin-top:12px"></div>
            <div id="ward-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderWardForm();
    loadWards();
}

function renderWardForm(w = null) {
    $("#ward-edit").innerHTML = `
    <form id="form-ward">
        <div class="form-row">
            <div class="field"><label>Name</label>
                <input name="name" required value="${w ? escape(w.name) : ""}">
            </div>
            <div class="field"><label>Code</label>
                <input name="code" value="${w ? escape(w.code) : ""}">
            </div>
        </div>

        <div class="field" style="margin-top:8px">
            <label>Area Description</label>
            <textarea name="area_description">${w ? escape(w.area_description) : ""}</textarea>
        </div>

        <button class="btn primary" style="margin-top:10px">${w ? "Update" : "Add"} Ward</button>
        ${w ? `<button class="btn ghost" id="cancel-ward" type="button">Cancel</button>` : ""}
    </form>
    `;

    $("#form-ward").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target;

        const payload = {
            name: f.name.value,
            code: f.code.value,
            area_description: f.area_description.value,
        };

        if (w) {
            await fetchJSON(`/wards/${w.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        } else {
            await fetchJSON("/wards", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        }

        renderWardForm();
        loadWards();
    };

    const cancel = $("#cancel-ward");
    if (cancel) cancel.onclick = () => renderWardForm();
}

async function loadWards() {
    const el = $("#ward-list");
    el.innerHTML = "Loading…";

    const rows = await fetchJSON("/wards");

    el.innerHTML = rows
        .map(
            (w) => `
        <div class="horizontal-item">
            <h3>${escape(w.name)}</h3>
            <div class="muted">Code: ${escape(w.code || "")}</div>

            <p style="margin-top:6px">${escape(w.area_description || "—")}</p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editWard(${w.id})">Edit</button>
                <button class="btn" onclick="deleteWard(${w.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editWard(id) {
    const rows = await fetchJSON("/wards");
    const w = rows.find((x) => x.id == id);
    if (!w) return alert("Not found");
    renderWardForm(w);
}

async function deleteWard(id) {
    if (!confirm("Delete?")) return;
    await fetchJSON(`/wards/${id}`, { method: "DELETE" });
    loadWards();
}

/* ==========================================================
   ASSIGNMENTS — Horizontal Cards + Indian Date Format
   ========================================================== */

async function renderAssignments() {
    app.innerHTML = `
        <div class="card">
            <h2>Assignments</h2>
            <div id="assign-edit" class="card" style="margin-top:12px"></div>
            <div id="assign-list" class="horizontal-list" style="margin-top:12px"></div>
        </div>
    `;

    renderAssignForm();
    loadAssignments();
}

async function renderAssignForm(a = null) {
    const vehicles = await fetchJSON("/vehicles");
    const wards = await fetchJSON("/wards");

    $("#assign-edit").innerHTML = `
    <form id="form-assign">
        <div class="form-row">
            <div class="field"><label>Vehicle</label>
                <select name="vehicle_id" required>
                    <option value="">-- Select --</option>
                    ${vehicles
                        .map(
                            (v) =>
                                `<option value="${v.id}" ${
                                    a?.vehicle_id == v.id ? "selected" : ""
                                }>${escape(v.registration_number)} (${escape(v.type)})</option>`
                        )
                        .join("")}
                </select>
            </div>
            <div class="field"><label>Ward</label>
                <select name="ward_id" required>
                    <option value="">-- Select --</option>
                    ${wards
                        .map(
                            (w) =>
                                `<option value="${w.id}" ${
                                    a?.ward_id == w.id ? "selected" : ""
                                }>${escape(w.name)}</option>`
                        )
                        .join("")}
                </select>
            </div>
        </div>

        <div class="form-row" style="margin-top:8px">
            <div class="field">
                <label>Start</label>
                <input type="datetime-local" name="start_datetime" required value="${
                    a ? toLocalValue(a.start_datetime) : ""
                }">
            </div>
            <div class="field">
                <label>End</label>
                <input type="datetime-local" name="end_datetime" required value="${
                    a ? toLocalValue(a.end_datetime) : ""
                }">
            </div>
        </div>

        <div class="field" style="margin-top:8px">
            <label>Notes</label>
            <textarea name="notes">${a ? escape(a.notes) : ""}</textarea>
        </div>

        <button class="btn primary" style="margin-top:10px">${
            a ? "Update" : "Add"
        } Assignment</button>
        ${a ? `<button class="btn ghost" id="cancel-assign" type="button">Cancel</button>` : ""}
    </form>
    `;

    $("#form-assign").onsubmit = async (ev) => {
        ev.preventDefault();
        const f = ev.target;

        const payload = {
            vehicle_id: f.vehicle_id.value,
            ward_id: f.ward_id.value,
            start_datetime: f.start_datetime.value,
            end_datetime: f.end_datetime.value,
            notes: f.notes.value,
        };

        if (a) {
            await fetchJSON(`/assignments/${a.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        } else {
            await fetchJSON("/assignments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
        }

        renderAssignForm();
        loadAssignments();
    };

    const cancel = $("#cancel-assign");
    if (cancel) cancel.onclick = () => renderAssignForm();
}

async function loadAssignments() {
    const el = $("#assign-list");
    el.innerHTML = "Loading…";

    const list = await fetchJSON("/assignments");

    el.innerHTML = list
        .map(
            (r) => `
        <div class="horizontal-item">
            <h3>${escape(r.registration_number)}</h3>
            <div class="muted">${escape(r.vehicle_type)}</div>

            <p style="margin-top:6px">
                Ward: ${escape(r.ward_name)}<br>
                Start: ${formatIndia(r.start_datetime)}<br>
                End: ${formatIndia(r.end_datetime)}
            </p>

            <p>${escape(r.notes || "")}</p>

            <div style="margin-top:10px; display:flex; justify-content:space-between">
                <button class="btn ghost" onclick="editAssignment(${r.id})">Edit</button>
                <button class="btn" onclick="deleteAssignment(${r.id})">Delete</button>
            </div>
        </div>`
        )
        .join("");
}

async function editAssignment(id) {
    const list = await fetchJSON("/assignments");
    const a = list.find((x) => x.id == id);
    if (!a) return alert("Not found");
    renderAssignForm(a);
}

async function deleteAssignment(id) {
    if (!confirm("Delete?")) return;
    await fetchJSON(`/assignments/${id}`, { method: "DELETE" });
    loadAssignments();
}

/* ==========================================================
   INITIALIZATION
   ========================================================== */

function init() {
    setupNav();

    const main = $("#main-layout");
    const overlay = $("#welcome-overlay");

    if (overlay) {
        $("#welcome-proceed")?.addEventListener("click", () => {
            overlay.style.display = "none";
            if (main) main.style.display = "grid";
            showView("departments");
        });

        $("#welcome-skip")?.addEventListener("click", () => {
            overlay.style.display = "none";
            if (main) main.style.display = "grid";
            showView("departments");
        });
    }

    if (!overlay) {
        if (main) main.style.display = "grid";
        showView("departments");
    }
}

window.onload = init;
