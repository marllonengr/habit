function Core() {
  const key = (d) =>
    [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map((n) => String(n).padStart(2, "0"))
      .join("-");
  const today = () => key(new Date()),
    date = (k) => new Date(k + "T12:00:00");
  function add(k, n) {
    let d = date(k);
    d.setDate(d.getDate() + n);
    return key(d);
  }
  const week = (k) => add(k, -((date(k).getDay() + 6) % 7));
  const units = ["min", "pág", "km", "kg"],
    icons = ["bolt", "book", "run", "scale", "heart", "star", "water", "check"];
  const palette = [
    "#A78BFA",
    "#65DEC1",
    "#FFAB75",
    "#80B9FF",
    "#FF88AD",
    "#FBD474",
  ];
  const uid = () =>
    Date.now().toString(36) + "-" + crypto.randomUUID().replaceAll("-", "");
  function initial(k = today()) {
    return {
      schema: 1,
      rev: 0,
      start: k,
      accent: 0,
      compact: false,
      logs: {},
      items: ["Exercícios físicos", "Leitura", "Corrida", "Pesagem"].map(
        (name, i) => ({
          id: uid(),
          versions: [
            {
              from: k,
              name,
              icon: icons[i],
              color: i,
              fields: [["min"], ["pág"], ["km", "min"], ["kg"]][i],
              days: [[0, 1, 2, 3, 4, 5, 6], [0, 1, 2, 3, 4, 5, 6], [6, 0], [1]][
                i
              ],
              once: "",
            },
          ],
        }),
      ),
    };
  }
  function list(s, k, all = false) {
    const out = [];
    for (const item of s.items) {
      if (item.end && k >= item.end) continue;
      let v;
      for (const a of item.versions) if (a.from <= k) v = a;
      if (
        v &&
        (all || (v.once ? v.once === k : v.days.includes(date(k).getDay())))
      )
        out.push({ ...v, id: item.id, record: (s.logs[k] || {})[item.id] });
    }
    return out;
  }
  function summary(s, k) {
    let rows = list(s, k),
      n = rows.filter((x) => x.record).length;
    return {
      rows,
      n,
      total: rows.length,
      pct: rows.length ? Math.round((100 * n) / rows.length) : 0,
    };
  }
  function stats(s, a, b) {
    let n = 0,
      total = 0,
      weight = [],
      sum = { min: 0, pág: 0, km: 0, run: 0, runs: 0 };
    for (let k = a < s.start ? s.start : a; k <= b; k = add(k, 1)) {
      let d = summary(s, k);
      n += d.n;
      total += d.total;
      for (let { record: r, fields } of d.rows)
        if (r) {
          if (r.kg) weight.push([k, r.kg]);
          sum.km += r.km || 0;
          sum["pág"] += r["pág"] || 0;
          if (fields.includes("km")) {
            sum.run += r.min || 0;
            sum.runs++;
          } else sum.min += r.min || 0;
        }
    }
    return {
      n,
      total,
      weight,
      sum,
      pct: total ? Math.round((n * 100) / total) : 0,
    };
  }
  function streak(s, k) {
    let count = 0;
    for (let day = k; day >= s.start; day = add(day, -1)) {
      let d = summary(s, day);
      if (d.total && d.n === d.total) count++;
      else if (day !== k && d.total) break;
    }
    return count;
  }
  function check(ok) {
    if (!ok)
      throw Error(
        "Dados inválidos ou incompatíveis. Confira os campos e a versão.",
      );
  }
  const valid = (k) =>
    typeof k === "string" &&
    /^(19|20|21)\d\d-\d\d-\d\d$/.test(k) &&
    key(date(k)) === k;
  const obj = (o) => o && typeof o === "object" && !Array.isArray(o);
  function validate(s) {
    check(
      s.schema === 1 &&
        Number.isSafeInteger(s.rev) &&
        s.rev >= 0 &&
        valid(s.start) &&
        typeof s.compact === "boolean" &&
        Number.isInteger(s.accent) &&
        palette[s.accent] &&
        Array.isArray(s.items) &&
        obj(s.logs),
    );
    const ids = new Set();
    for (let i of s.items) {
      check(
        typeof i.id === "string" &&
          /^[a-z0-9]+-[a-z0-9]+$/.test(i.id) &&
          !ids.has(i.id) &&
          Array.isArray(i.versions) &&
          i.versions.length,
      );
      ids.add(i.id);
      let last = "";
      for (let v of i.versions) {
        check(
          valid(v.from) &&
            v.from >= s.start &&
            v.from > last &&
            typeof v.name === "string" &&
            v.name.trim() &&
            v.name.length <= 60 &&
            icons.includes(v.icon) &&
            Number.isInteger(v.color) &&
            palette[v.color],
        );
        check(
          Array.isArray(v.days) &&
            Array.isArray(v.fields) &&
            v.fields.every((f) => units.includes(f)) &&
            new Set(v.fields).size === v.fields.length,
        );
        check(
          v.once
            ? valid(v.once) && v.once >= v.from && !v.days.length
            : v.once === "" &&
                v.days.length &&
                v.days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6) &&
                new Set(v.days).size === v.days.length,
        );
        last = v.from;
      }
      check(i.end === undefined || (valid(i.end) && i.end >= last));
    }
    for (const [k, logs] of Object.entries(s.logs)) {
      check(valid(k) && k >= s.start && obj(logs));
      let rows = list(s, k);
      for (const [id, r] of Object.entries(logs)) {
        let x = rows.find((h) => h.id === id);
        check(
          x &&
            obj(r) &&
            Object.entries(r).every(
              ([f, v]) =>
                x.fields.includes(f) &&
                Number.isFinite(v) &&
                v > 0 &&
                v <= 100000 &&
                (f !== "pág" || Number.isInteger(v)),
            ),
        );
      }
    }
    return s;
  }
  // Alterações de agenda são válidas a partir de hoje.
  function change(state, a, k = today()) {
    let s = JSON.parse(JSON.stringify(state)),
      i = s.items.findIndex((x) => x.id === a.id),
      item = s.items[i];
    switch (a.type) {
      case "record": {
        check(
          valid(a.day) &&
            a.day <= k &&
            list(s, a.day).some((x) => x.id === a.id),
        );
        let logs = s.logs[a.day] || (s.logs[a.day] = {});
        if (a.value === null) delete logs[a.id];
        else {
          check(obj(a.value));
          logs[a.id] = a.value;
        }
        break;
      }
      case "save": {
        let { name, icon, color, once, days, fields } = a.data,
          v = { from: k, name, icon, color, once, days, fields };
        if (!a.id) s.items.push({ id: uid(), versions: [v] });
        else {
          check(item && !item.end);
          if (item.versions[item.versions.length - 1].from === k)
            item.versions.pop();
          item.versions.push(v);
          if (
            (s.logs[k] || {})[a.id] &&
            (!list(s, k).some((x) => x.id === a.id) ||
              Object.keys(s.logs[k][a.id]).some((f) => !fields.includes(f)))
          )
            throw Error(
              "A alteração conflita com o registro de hoje. Preserve os campos e o dia ou edite o registro primeiro.",
            );
        }
        break;
      }
      case "delete":
        check(item && !item.end);
        item.end = (s.logs[k] || {})[a.id] ? add(k, 1) : k;
        break;
      case "move": {
        check(item && [-1, 1].includes(a.step));
        let j = i + a.step;
        while (s.items[j]) {
          let target = s.items[j],
            v = target.versions[target.versions.length - 1];
          if (!target.end && (!v.once || v.once >= k)) break;
          j += a.step;
        }
        if (s.items[j]) [s.items[i], s.items[j]] = [s.items[j], item];
        break;
      }
      case "prefs":
        s.accent = a.accent;
        s.compact = a.compact;
        break;
      case "reset":
        s = initial(k);
        break;
      case "import":
        s = validate(JSON.parse(a.json));
        break;
      default:
        check(false);
    }
    s.rev = state.rev + 1;
    return validate(s);
  }
  return {
    key,
    date,
    today,
    add,
    week,
    initial,
    list,
    summary,
    stats,
    streak,
    validate,
    change,
    palette,
    units,
    icons,
  };
}
export default Core();
