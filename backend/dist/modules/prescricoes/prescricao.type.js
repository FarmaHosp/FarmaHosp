"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetorEmfermaria = exports.StatusPrescricao = void 0;
var StatusPrescricao;
(function (StatusPrescricao) {
    StatusPrescricao["PENDENTE"] = "PENDENTE";
    StatusPrescricao["PARCIALMENTE_DISPENSADA"] = "PARCIALMENTE_DISPENSADA";
    StatusPrescricao["DISPENSADA"] = "DISPENSADA";
    StatusPrescricao["RECUSADA"] = "RECUSADA";
})(StatusPrescricao || (exports.StatusPrescricao = StatusPrescricao = {}));
var SetorEmfermaria;
(function (SetorEmfermaria) {
    SetorEmfermaria["UTI_ADULTO"] = "UTI ADULTO";
    SetorEmfermaria["CLINICA_MEDICA"] = "CLINICA MEDICA";
    SetorEmfermaria["ENFERMARIA"] = "ENFERMARIA";
})(SetorEmfermaria || (exports.SetorEmfermaria = SetorEmfermaria = {}));
