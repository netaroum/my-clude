    // 登山ルート (赤い線)
    const rt = ROUTES[mt.id];
    routeOut = false;
    if (rt) {
      const kmh = DEM[mt.id].h, c0 = Math.cos(mt.lat * Math.PI / 180);
      const toW = (la, lo) => [(lo - mt.lon) * 111.32 * c0 / (2 * kmh) * WORLD, -(la - mt.lat) * 110.54 / (2 * kmh) * WORLD];
      const hAt = (x, z) => {
        const gx = (x / WORLD + 0.5) * (GRID - 1), gy = (z / WORLD + 0.5) * (GRID - 1);
        const x0 = Math.max(0, Math.min(GRID - 2, Math.floor(gx))), y0 = Math.max(0, Math.min(GRID - 2, Math.floor(gy))), dx = gx - x0, dy = gy - y0, i = y0 * GRID + x0;
        return yOf(e[i] * (1 - dx) * (1 - dy) + e[i + 1] * dx * (1 - dy) + e[i + GRID] * (1 - dx) * dy + e[i + GRID + 1] * dx * dy);
      };
      const mat = new THREE.MeshLambertMaterial({ color: 0xe23d28, emissive: 0x5a0e00 });
      let seg = [];
      const flush = () => {
        if (seg.length > 1) group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(seg), seg.length * 2, 0.045, 6, false), mat));
        seg = [];
      };
      rt.p.forEach(([la, lo], i) => {
        const [x, z] = toW(la, lo), inside = Math.abs(x) < half - 0.02 && Math.abs(z) < half - 0.02;
        if (inside) seg.push(new THREE.Vector3(x, hAt(x, z) + 0.07, z)); else { flush(); if (i === 0) routeOut = true; }
      });
      flush();
      const [fx, fz] = toW(rt.p[0][0], rt.p[0][1]);
      if (!routeOut) {
        const st = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0x333333 }));
        st.position.set(fx, hAt(fx, fz) + 0.12, fz);
        group.add(st);
      }
    }
