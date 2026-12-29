-- 0128 · Apaga los paquetes de particulares (Básico / Medio / Premium). Ya no se usan: la app ni los enseña ni los cobra.
-- No borra nada: la tabla paquetes_particular y lo ya guardado en las obras se quedan como estaban (por si hace falta consultarlo).
-- Solo pone el interruptor ajustes_pagos.paquetes_activos en «apagado»: así el extra de los paquetes es 0 en cualquier pago.
-- Se puede ejecutar más de una vez. Para volver a encenderlo: update ajustes_pagos set paquetes_activos = true;
begin;
update ajustes_pagos set paquetes_activos = false where paquetes_activos is distinct from false;
commit;
-- Comprobación: select paquetes_activos from ajustes_pagos;   -- debe salir false