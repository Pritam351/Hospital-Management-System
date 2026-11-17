import Test from "./laboratoryTestModel.js";
import Order from "./laboratoryOrderModel.js";
import Sample from "./laboratorySampleModel.js";
import Result from "./laboratoryResultModel.js";
import Encounter from "../encounters/encounterModel.js";
import DoctorProfile from "../doctors/doctorProfileModel.js";
import Patient from "../patients/patientModel.js";
import { buildTenantFilter } from "../../middleware/tenantScope.js";
import { httpError } from "../../utils/httpError.js";
import { writeAuditLog } from "../../utils/audit.js";
const scope = (req, f = {}) => buildTenantFilter(req.user, f);
const audit = (req, action, resource, item) =>
  writeAuditLog(req, { hospitalId: item.hospitalId, action, resource, resourceId: item._id });
export const createTest = async (req, res, next) => {
  try {
    const test = await Test.create({
      ...req.body,
      hospitalId: req.user.hospitalId,
      code: req.body.code?.toUpperCase(),
    });
    await audit(req, "LAB_TEST_CREATED", "LaboratoryTest", test);
    res.status(201).json({ success: true, data: { test } });
  } catch (e) {
    next(e);
  }
};
export const listTests = async (req, res, next) => {
  try {
    const tests = await Test.find(
      scope(
        req,
        req.query.isActive === undefined ? {} : { isActive: req.query.isActive === "true" }
      )
    );
    res.json({ success: true, data: { tests } });
  } catch (e) {
    next(e);
  }
};
export const updateTest = async (req, res, next) => {
  try {
    const test = await Test.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      new: true,
      runValidators: true,
    });
    if (!test) {
      throw httpError(404, "Laboratory test not found");
    }
    await audit(req, "LAB_TEST_UPDATED", "LaboratoryTest", test);
    res.json({ success: true, data: { test } });
  } catch (e) {
    next(e);
  }
};
export const createOrder = async (req, res, next) => {
  try {
    const doctor = await DoctorProfile.findOne({
      userId: req.user._id,
      hospitalId: req.user.hospitalId,
    });
    const encounter = await Encounter.findOne(scope(req, { _id: req.body.encounterId }));
    if (!doctor || !encounter || String(encounter.doctorId) !== String(doctor._id)) {
      throw httpError(403, "Authorised encounter is required");
    }
    const tests = await Test.find(
      scope(req, { _id: { $in: req.body.testIds || [] }, isActive: true })
    );
    if (!tests.length || tests.length !== (req.body.testIds || []).length) {
      throw httpError(400, "Active hospital tests are required");
    }
    const order = await Order.create({
      hospitalId: encounter.hospitalId,
      patientId: encounter.patientId,
      encounterId: encounter._id,
      doctorId: doctor._id,
      priority: req.body.priority,
      tests: tests.map((t) => ({
        testId: t._id,
        name: t.name,
        code: t.code,
        sampleType: t.sampleType,
        price: t.price,
      })),
      orderNumber: `LAB-${Date.now()}-${String(encounter._id).slice(-4)}`,
    });
    await audit(req, "LAB_ORDER_CREATED", "LaboratoryOrder", order);
    res.status(201).json({ success: true, data: { order } });
  } catch (e) {
    next(e);
  }
};
export const listOrders = async (req, res, next) => {
  try {
    const f = scope(req, {});
    if (req.user.role === "PATIENT") {
      const p = await Patient.findOne({ userId: req.user._id, hospitalId: req.user.hospitalId });
      f.patientId = p?._id || null;
      f.status = "RELEASED";
    }
    const orders = await Order.find(f).sort({ createdAt: -1 });
    res.json({ success: true, data: { orders } });
  } catch (e) {
    next(e);
  }
};
export const getOrder = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    if (!order) {
      throw httpError(404, "Laboratory order not found");
    }
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (order.status !== "RELEASED" || String(order.patientId) !== String(patient?._id)) {
        throw httpError(403, "Laboratory order access denied");
      }
    }
    res.json({ success: true, data: { order } });
  } catch (e) {
    next(e);
  }
};
export const changeOrderStatus = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    const allowed = {
      ORDERED: ["CANCELLED", "SAMPLE_COLLECTED"],
      SAMPLE_COLLECTED: ["PROCESSING", "REJECTED"],
      PROCESSING: ["RESULT_ENTERED"],
      RESULT_ENTERED: ["VERIFIED"],
      VERIFIED: ["RELEASED"],
    };
    if (!order || !allowed[order.status]?.includes(req.body.status)) {
      throw httpError(409, "Invalid order status transition");
    }
    order.status = req.body.status;
    if (req.body.status === "CANCELLED") {
      order.cancellationReason = req.body.reason || "";
    }
    await order.save();
    await audit(req, `LAB_ORDER_${order.status}`, "LaboratoryOrder", order);
    res.json({ success: true, data: { order } });
  } catch (e) {
    next(e);
  }
};
export const collectSample = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id, status: "ORDERED" }));
    if (!order) {
      throw httpError(409, "Order is not available for sample collection");
    }
    const sample = await Sample.create({
      ...req.body,
      hospitalId: order.hospitalId,
      orderId: order._id,
      collectedBy: req.user._id,
      sampleIdentifier: req.body.sampleIdentifier?.toUpperCase(),
    });
    order.status = "SAMPLE_COLLECTED";
    await order.save();
    await audit(req, "LAB_SAMPLE_COLLECTED", "LaboratorySample", sample);
    res.status(201).json({ success: true, data: { sample } });
  } catch (e) {
    next(e);
  }
};
export const updateSample = async (req, res, next) => {
  try {
    const sample = await Sample.findOneAndUpdate(scope(req, { _id: req.params.id }), req.body, {
      new: true,
      runValidators: true,
    });
    if (!sample) {
      throw httpError(404, "Sample not found");
    }
    await audit(req, "LAB_SAMPLE_UPDATED", "LaboratorySample", sample);
    res.json({ success: true, data: { sample } });
  } catch (e) {
    next(e);
  }
};
export const enterResult = async (req, res, next) => {
  try {
    const order = await Order.findOne(
      scope(req, { _id: req.params.id, status: { $in: ["SAMPLE_COLLECTED", "PROCESSING"] } })
    );
    if (!order || !order.tests.some((t) => String(t.testId) === String(req.body.testId))) {
      throw httpError(400, "Valid processing order test is required");
    }
    const result = await Result.create({
      ...req.body,
      hospitalId: order.hospitalId,
      orderId: order._id,
      enteredBy: req.user._id,
      history: [{ action: "ENTERED", by: req.user._id }],
    });
    order.status = "RESULT_ENTERED";
    await order.save();
    await audit(req, "LAB_RESULT_ENTERED", "LaboratoryResult", result);
    res.status(201).json({ success: true, data: { result } });
  } catch (e) {
    next(e);
  }
};
export const listResults = async (req, res, next) => {
  try {
    const order = await Order.findOne(scope(req, { _id: req.params.id }));
    if (!order) {
      throw httpError(404, "Laboratory order not found");
    }
    const f = { orderId: order._id };
    if (req.user.role === "PATIENT") {
      const patient = await Patient.findOne({
        userId: req.user._id,
        hospitalId: req.user.hospitalId,
      });
      if (String(order.patientId) !== String(patient?._id)) {
        throw httpError(403, "Laboratory results access denied");
      }
      f.status = "RELEASED";
    }
    const results = await Result.find(f);
    res.json({ success: true, data: { results } });
  } catch (e) {
    next(e);
  }
};
export const resultAction = (action) => async (req, res, next) => {
  try {
    const result = await Result.findOne(
      scope(req, { _id: req.params.id, status: action === "VERIFIED" ? "ENTERED" : "VERIFIED" })
    );
    if (!result) {
      throw httpError(409, "Result is not ready for this action");
    }
    result.status = action;
    result.history.push({ action, by: req.user._id });
    if (action === "VERIFIED") {
      result.verifiedBy = req.user._id;
    } else {
      result.releasedBy = req.user._id;
    }
    await result.save();
    if (action === "RELEASED") {
      await Order.updateOne(
        { _id: result.orderId, status: "VERIFIED" },
        { $set: { status: "RELEASED" } }
      );
    }
    await audit(req, `LAB_RESULT_${action}`, "LaboratoryResult", result);
    res.json({ success: true, data: { result } });
  } catch (e) {
    next(e);
  }
};
