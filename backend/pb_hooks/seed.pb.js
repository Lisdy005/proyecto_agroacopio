/// <reference path="../pb_data/types.d.ts" />

// Comando propio: ./pocketbase seed
// Borra los datos y vuelve a cargar los de prueba con fechas relativas a hoy.
$app.rootCmd.addCommand(new Command({
  use: "seed",
  short: "Recarga los datos de prueba de AgroAcopio con fechas de hoy",
  run: () => {
    require(`${__hooks}/lib/seed.js`).sembrar($app);
    console.log("Datos de prueba cargados.");
  },
}));
