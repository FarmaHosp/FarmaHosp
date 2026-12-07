"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SetorEnfermaria = exports.StatusPrescricao = void 0;
var StatusPrescricao;
(function (StatusPrescricao) {
    StatusPrescricao["PENDENTE"] = "PENDENTE";
    StatusPrescricao["PARCIALMENTE_DISPENSADA"] = "PARCIALMENTE_DISPENSADA";
    StatusPrescricao["DISPENSADA"] = "DISPENSADA";
    StatusPrescricao["RECUSADA"] = "RECUSADA";
})(StatusPrescricao || (exports.StatusPrescricao = StatusPrescricao = {}));
var SetorEnfermaria;
(function (SetorEnfermaria) {
    SetorEnfermaria["UTI_ADULTO"] = "UTI_ADULTO";
    SetorEnfermaria["CLINICA_MEDICA"] = "CLINICA_MEDICA";
    SetorEnfermaria["ENFERMARIA"] = "ENFERMARIA";
})(SetorEnfermaria || (exports.SetorEnfermaria = SetorEnfermaria = {}));
