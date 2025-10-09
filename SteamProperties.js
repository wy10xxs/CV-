// utils/SteamProperties.js
const XSteam = require('./xsteam.js');

class SteamProperties {
  constructor() {
    this.steam = XSteam;
  }

  // 摄氏度转开尔文
  _cToK(celsius) {
    return celsius + 273.15;
  }

  // 开尔文转摄氏度
  _kToC(kelvin) {
    return kelvin - 273.15;
  }

  // 根据压力和温度查询物性
  getPropertiesByPT(pressure, temperature) {
    try {
      const temperatureK = this._cToK(temperature);
      const enthalpy = this.steam.h_pT(pressure, temperatureK);
      const entropy = this.steam.s_pT(pressure, temperatureK);
      const volume = this.steam.v_pT(pressure, temperatureK);
      const density = this.steam.rho_pT(pressure, temperatureK);
      
      let internalEnergy, specificHeatConstantPressure, specificHeatConstantVolume, speedOfSound;
      let quality, region, phase;
      
      try {
        internalEnergy = this.steam.u_pT(pressure, temperatureK);
        specificHeatConstantPressure = this.steam.Cp_pT(pressure, temperatureK);
        specificHeatConstantVolume = this.steam.Cv_pT(pressure, temperatureK);
        speedOfSound = this.steam.w_pT(pressure, temperatureK);
        
        quality = this._calculateQuality(pressure, temperatureK, enthalpy);
        region = this._determineRegion(pressure, temperatureK);
        phase = this._determinePhase(region, quality);
        
      } catch (e) {
        internalEnergy = 0;
        specificHeatConstantPressure = 0;
        specificHeatConstantVolume = 0;
        speedOfSound = 0;
        quality = 0;
        region = 2;
        phase = '过热蒸汽';
      }

      return {
        pressure,
        temperature,
        enthalpy,
        entropy,
        volume,
        density,
        internalEnergy,
        specificHeatConstantPressure,
        specificHeatConstantVolume,
        speedOfSound,
        quality,
        region,
        phase
      };
    } catch (error) {
      throw new Error(`PT查询失败: ${error.message}`);
    }
  }

  // 根据压力和比焓查询物性
  getPropertiesByPH(pressure, enthalpy) {
    try {
      const temperature = this.steam.T_ph(pressure, enthalpy);
      const entropy = this.steam.s_ph(pressure, enthalpy);
      const volume = this.steam.v_ph(pressure, enthalpy);
      const density = this.steam.rho_ph(pressure, enthalpy);
      const quality = this.steam.x_ph(pressure, enthalpy);
     
      return {
        pressure,
        temperature: this._kToC(temperature),
        enthalpy,
        entropy,
        volume,
        density,
        quality,
       
        region: this._determineRegion(pressure, temperature),
        phase: this._determinePhase(4, quality)
      };
    } catch (error) {
      throw new Error(`PH查询失败: ${error.message}`);
    }
  }

  // 根据压力和比熵查询物性
  getPropertiesByPS(pressure, entropy) {
    try {
      const temperature = this.steam.T_ps(pressure, entropy);
      const enthalpy = this.steam.h_ps(pressure, entropy);
      const volume = this.steam.v_ps(pressure, entropy);
      const density = this.steam.rho_ps(pressure, entropy);
      const quality = this.steam.x_ps(pressure, entropy);
      
      return {
        pressure,
        temperature: this._kToC(temperature),
        enthalpy,
        entropy,
        volume,
        density,
        quality,
        region: this._determineRegion(pressure, temperature),
        phase: this._determinePhase(4, quality)
      };
    } catch (error) {
      throw new Error(`PS查询失败: ${error.message}`);
    }
  }

  // 计算干度
  _calculateQuality(pressure, temperatureK, enthalpy) {
    try {
      const satData = this.getSaturatedSteamTable(pressure);
      const hf = satData.liquid.enthalpy;
      const hg = satData.vapor.enthalpy;
      
      if (enthalpy <= hf) return 0;
      if (enthalpy >= hg) return 1;
      return (enthalpy - hf) / (hg - hf);
    } catch (e) {
      return 0;
    }
  }

  // 判断IF97区域
  _determineRegion(pressure, temperatureK) {
    try {
      const tsat = this.steam.Tsat_p(pressure);
      
      if (temperatureK < tsat - 0.1) {
        return 1; // 过冷水区域
      } else if (Math.abs(temperatureK - tsat) < 0.1) {
        return 4; // 饱和区域
      } else {
        return 2; // 过热蒸汽区域
      }
    } catch (e) {
      return 2;
    }
  }

  // 判断物相
  _determinePhase(region, quality) {
    switch (region) {
      case 1:
        return '1区，液态水';
      case 2:
        return '2区，过热蒸汽';
      case 3:
        return '3区，超临界流体';
      case 4:
        if (quality <= 0.01) return '4区，饱和水';
        if (quality >= 0.99) return '4区，饱和蒸汽';
        return `湿蒸汽 (x=${quality.toFixed(3)})`;
      case 5:
        return '5区，低压高温区';
      default:
        return '未知';
    }
  }

  // 获取饱和蒸汽表
  getSaturatedSteamTable(pressure) {
    try {
      const saturationTemperatureK = this.steam.Tsat_p(pressure);
      const liquidEnthalpy = this.steam.hL_p(pressure);
      const vaporEnthalpy = this.steam.hV_p(pressure);
      const liquidEntropy = this.steam.sL_p(pressure);
      const vaporEntropy = this.steam.sV_p(pressure);
      const liquidVolume = this.steam.vL_p(pressure);
      const vaporVolume = this.steam.vV_p(pressure);
      const liquidInternalEnergy = this.steam.uL_p(pressure);
      const vaporInternalEnergy = this.steam.uV_p(pressure);
      const liquidSpecificHeat = this.steam.CpL_p(pressure);
      const vaporSpecificHeat = this.steam.CpV_p(pressure);
      const liquidSpeedOfSound = this.steam.wL_p(pressure);
      const vaporSpeedOfSound = this.steam.wV_p(pressure);

      const saturationTemperature = this._kToC(saturationTemperatureK);

      return {
        pressure,
        saturationTemperature,
        saturationTemperatureK,
        liquid: {
          enthalpy: liquidEnthalpy,
          entropy: liquidEntropy,
          volume: liquidVolume,
          density: 1 / liquidVolume,
          internalEnergy: liquidInternalEnergy,
          specificHeatConstantPressure: liquidSpecificHeat,
          specificHeatConstantVolume: liquidSpecificHeat * 0.8, // 近似值
          speedOfSound: liquidSpeedOfSound
        },
        vapor: {
          enthalpy: vaporEnthalpy,
          entropy: vaporEntropy,
          volume: vaporVolume,
          density: 1 / vaporVolume,
          internalEnergy: vaporInternalEnergy,
          specificHeatConstantPressure: vaporSpecificHeat,
          specificHeatConstantVolume: vaporSpecificHeat * 0.8, // 近似值
          speedOfSound: vaporSpeedOfSound
        },
        evaporation: {
          enthalpy: vaporEnthalpy - liquidEnthalpy,
          entropy: vaporEntropy - liquidEntropy,
          volume: vaporVolume - liquidVolume
        }
      };
    } catch (error) {
      throw new Error(`饱和状态计算失败: ${error.message}`);
    }
  }

  // 根据温度获取饱和压力
  getSaturationPressure(temperature) {
    try {
      const temperatureK = this._cToK(temperature);
      const pressure = this.steam.psat_T(temperatureK);
      return pressure;
    } catch (error) {
      throw new Error(`饱和压力计算失败: ${error.message}`);
    }
  }

  // 测试方法
  testCalculation() {
    try {
      const testPressure = 1.0;
      const testTemperature = 200;
      const testTemperatureK = this._cToK(testTemperature);
      
      const enthalpy = this.steam.h_pT(testPressure, testTemperatureK);
      const entropy = this.steam.s_pT(testPressure, testTemperatureK);
      const volume = this.steam.v_pT(testPressure, testTemperatureK);
      
      if (isNaN(enthalpy) || isNaN(entropy) || isNaN(volume)) {
        throw new Error('XSteam库测试失败');
      }
      
      return true;
    } catch (error) {
      console.error('XSteam库测试失败:', error);
      return false;
    }
  }
}

module.exports = SteamProperties;