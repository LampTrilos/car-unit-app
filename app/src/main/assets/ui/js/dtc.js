/* Generic OBD-II trouble-code descriptions (SAE J2012 common P0 codes) */
(function () {
  'use strict';
  var D = {
    P0010: 'Camshaft position actuator circuit (Bank 1)', P0011: 'Camshaft timing over-advanced (Bank 1)', P0012: 'Camshaft timing over-retarded (Bank 1)',
    P0016: 'Crankshaft / camshaft position correlation', P0030: 'O2 sensor heater control circuit (B1S1)', P0031: 'O2 sensor heater circuit low (B1S1)',
    P0037: 'O2 sensor heater circuit low (B1S2)', P0038: 'O2 sensor heater circuit high (B1S2)', P0100: 'Mass air flow circuit malfunction',
    P0101: 'Mass air flow circuit range/performance', P0102: 'Mass air flow circuit low input', P0103: 'Mass air flow circuit high input',
    P0105: 'MAP/barometric pressure circuit', P0106: 'MAP sensor range/performance', P0110: 'Intake air temperature circuit',
    P0112: 'Intake air temperature circuit low', P0113: 'Intake air temperature circuit high', P0115: 'Engine coolant temperature circuit',
    P0116: 'Coolant temperature range/performance', P0117: 'Coolant temperature circuit low', P0118: 'Coolant temperature circuit high',
    P0120: 'Throttle position sensor circuit', P0121: 'Throttle position sensor range/performance', P0122: 'Throttle position sensor low',
    P0123: 'Throttle position sensor high', P0125: 'Insufficient coolant temp for closed loop', P0128: 'Thermostat below regulating temperature',
    P0130: 'O2 sensor circuit (B1S1)', P0131: 'O2 sensor low voltage (B1S1)', P0132: 'O2 sensor high voltage (B1S1)', P0133: 'O2 sensor slow response (B1S1)',
    P0134: 'O2 sensor no activity (B1S1)', P0135: 'O2 sensor heater circuit (B1S1)', P0136: 'O2 sensor circuit (B1S2)', P0137: 'O2 sensor low voltage (B1S2)',
    P0138: 'O2 sensor high voltage (B1S2)', P0139: 'O2 sensor slow response (B1S2)', P0141: 'O2 sensor heater circuit (B1S2)',
    P0171: 'System too lean (Bank 1)', P0172: 'System too rich (Bank 1)', P0174: 'System too lean (Bank 2)', P0175: 'System too rich (Bank 2)',
    P0200: 'Injector circuit malfunction', P0201: 'Injector circuit — cylinder 1', P0202: 'Injector circuit — cylinder 2', P0203: 'Injector circuit — cylinder 3', P0204: 'Injector circuit — cylinder 4',
    P0217: 'Engine overtemperature condition', P0219: 'Engine overspeed condition', P0220: 'Throttle position sensor B circuit',
    P0300: 'Random / multiple cylinder misfire', P0301: 'Cylinder 1 misfire', P0302: 'Cylinder 2 misfire', P0303: 'Cylinder 3 misfire', P0304: 'Cylinder 4 misfire',
    P0325: 'Knock sensor circuit', P0327: 'Knock sensor circuit low', P0328: 'Knock sensor circuit high', P0335: 'Crankshaft position sensor circuit',
    P0336: 'Crankshaft position sensor range/performance', P0340: 'Camshaft position sensor circuit', P0341: 'Camshaft position sensor range/performance',
    P0351: 'Ignition coil A circuit', P0352: 'Ignition coil B circuit', P0353: 'Ignition coil C circuit', P0354: 'Ignition coil D circuit',
    P0400: 'EGR flow malfunction', P0401: 'EGR flow insufficient', P0402: 'EGR flow excessive', P0420: 'Catalyst efficiency below threshold (Bank 1)',
    P0421: 'Warm-up catalyst efficiency below threshold', P0430: 'Catalyst efficiency below threshold (Bank 2)', P0440: 'EVAP system malfunction',
    P0441: 'EVAP incorrect purge flow', P0442: 'EVAP small leak detected', P0443: 'EVAP purge control valve circuit', P0446: 'EVAP vent control circuit',
    P0450: 'EVAP pressure sensor', P0451: 'EVAP pressure sensor range/performance', P0455: 'EVAP large leak detected', P0456: 'EVAP very small leak detected',
    P0500: 'Vehicle speed sensor', P0505: 'Idle control system', P0506: 'Idle RPM lower than expected', P0507: 'Idle RPM higher than expected',
    P0560: 'System voltage', P0562: 'System voltage low', P0563: 'System voltage high', P0600: 'Serial communication link',
    P0601: 'ECU memory checksum error', P0603: 'ECU keep-alive memory error', P0604: 'ECU RAM error', P0606: 'ECU processor fault',
    P0700: 'Transmission control system', P0705: 'Transmission range sensor', P0715: 'Input/turbine speed sensor', P0720: 'Output speed sensor',
    P0740: 'Torque converter clutch circuit', P0750: 'Shift solenoid A', P0755: 'Shift solenoid B', P0770: 'Shift solenoid E'
  };
  NC.dtcDesc = function (code) {
    if (D[code]) return D[code];
    var sys = { P: 'Powertrain', C: 'Chassis', B: 'Body', U: 'Network' }[code[0]] || 'Unknown';
    var gen = code[1] === '0' || code[1] === '2' ? 'generic' : 'manufacturer-specific';
    var sub = { '1': 'fuel & air metering', '2': 'fuel & air (injectors)', '3': 'ignition / misfire', '4': 'emission controls', '5': 'speed & idle control',
      '6': 'computer & outputs', '7': 'transmission', '8': 'transmission', 'A': 'hybrid propulsion' }[code[2]];
    return sys + ' — ' + gen + (code[0] === 'P' && sub ? ', ' + sub : '') + ' code';
  };
})();
