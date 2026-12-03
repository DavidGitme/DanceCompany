/*
 * Software de terceros que usa la plataforma (verificado contra package.json y requirements.txt).
 * Lo muestra la página /licencias.
 */
export const licencias = [
  { grupo: "Interfaz", items: [
    ["React y React DOM", "MIT"], ["Vite", "MIT"], ["Tailwind CSS", "MIT"], ["TypeScript", "Apache-2.0"], ["Heroicons", "MIT"],
  ] },
  { grupo: "Servidor", items: [
    ["FastAPI", "MIT"], ["Uvicorn", "BSD-3-Clause"], ["Pydantic", "MIT"], ["SQLAlchemy", "MIT"], ["psycopg", "LGPL-3.0"],
    ["PyJWT", "MIT"], ["pwdlib y argon2-cffi", "MIT"], ["email-validator", "Unlicense"], ["python-multipart", "Apache-2.0"], ["vercel-blob", "MIT"],
  ] },
  { grupo: "Tipografías", items: [
    ["Anton", "OFL-1.1"], ["Barlow Condensed", "OFL-1.1"], ["Inter", "OFL-1.1"], ["Big Shoulders Display", "OFL-1.1"],
  ] },
]
