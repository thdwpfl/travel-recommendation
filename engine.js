/* Deterministic MultVAE inference. No user identity, demographic, storage or network API. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.TravelInference = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  function selectedItems(values, count) {
    if (!Array.isArray(values)) throw new Error('선택한 장소 목록을 확인해 주세요.');
    const selected = [...new Set(values)];
    if (!selected.length || selected.some(v => !Number.isInteger(v) || v < 0 || v >= count)) {
      throw new Error('관광지 목록에서 한 곳 이상 선택해 주세요.');
    }
    return selected.sort((a, b) => a - b);
  }
  function attach(member, arrayBuffer) {
    if (!(arrayBuffer instanceof ArrayBuffer) || arrayBuffer.byteLength !== member.byte_length || arrayBuffer.byteLength % 4) {
      throw new Error('모델 파일의 크기가 맞지 않습니다.');
    }
    const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
    if (!littleEndian) throw new Error('이 브라우저의 숫자 저장 형식은 지원하지 않습니다.');
    const weights = new Float32Array(arrayBuffer);
    for (const value of weights) if (!Number.isFinite(value)) throw new Error('모델 가중치가 올바르지 않습니다.');
    let previous = member.num_items;
    for (const layer of member.layers) {
      const [output, input] = layer.weight.shape;
      if (input !== previous || output < 1 || layer.bias.shape[0] !== output ||
          !Number.isInteger(layer.weight.offset) || !Number.isInteger(layer.bias.offset) ||
          layer.weight.offset < 0 || layer.bias.offset < 0 ||
          layer.weight.offset + input * output > weights.length || layer.bias.offset + output > weights.length) {
        throw new Error('모델 층의 연결이 올바르지 않습니다.');
      }
      previous = output;
    }
    if (previous !== member.num_items) throw new Error('모델 출력과 장소 목록이 다릅니다.');
    return { manifest: member, weights };
  }
  function linear(layer, weights, input, sparse, norm) {
    const [outputs, inputs] = layer.weight.shape;
    const result = new Float32Array(outputs);
    for (let row = 0; row < outputs; row++) {
      const offset = layer.weight.offset + row * inputs;
      let total = weights[layer.bias.offset + row];
      if (sparse) {
        for (const column of sparse) total += weights[offset + column] * norm;
      } else {
        for (let column = 0; column < inputs; column++) total += weights[offset + column] * input[column];
      }
      const value = Math.fround(total);
      result[row] = layer.activation === 'tanh' ? Math.fround(Math.tanh(value)) : value;
      if (!Number.isFinite(result[row])) throw new Error('추천 계산 중 유효하지 않은 값이 발생했습니다.');
    }
    return result;
  }
  function scoreMember(model, selected) {
    const chosen = selectedItems(selected, model.manifest.num_items);
    // PyTorch F.normalize of a binary float32 vector, dropout disabled.
    const norm = Math.fround(1 / Math.fround(Math.sqrt(chosen.length)));
    let current = null;
    model.manifest.layers.forEach((layer, index) => {
      current = linear(layer, model.weights, current, index === 0 ? chosen : null, norm);
    });
    return current;
  }
  function scoreEnsemble(models, selected) {
    if (!models.length) throw new Error('추천 모델이 없습니다.');
    const count = models[0].manifest.num_items;
    const chosen = selectedItems(selected, count);
    const sum = new Float64Array(count);
    for (const member of models) {
      if (member.manifest.num_items !== count) throw new Error('모델의 장소 목록이 다릅니다.');
      const scores = scoreMember(member, chosen);
      for (let i = 0; i < count; i++) sum[i] += scores[i];
    }
    // Matches the final evaluator: float64 accumulation, then float32 output.
    return Float32Array.from(sum, value => Math.fround(value / models.length));
  }
  function topK(scores, selected, k = 10) {
    if (!Number.isInteger(k) || k < 1) throw new Error('추천 개수를 확인해 주세요.');
    const excluded = new Set(selectedItems(selected, scores.length));
    const candidates = [];
    for (let i = 0; i < scores.length; i++) {
      if (!Number.isFinite(scores[i])) throw new Error('추천 점수가 올바르지 않습니다.');
      if (!excluded.has(i)) candidates.push(i);
    }
    candidates.sort((a, b) => scores[b] - scores[a] || a - b);
    return candidates.slice(0, k);
  }
  return { attach, scoreMember, scoreEnsemble, topK, selectedItems };
});
